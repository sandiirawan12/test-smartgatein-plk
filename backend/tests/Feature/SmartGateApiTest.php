<?php

namespace Tests\Feature;

use App\Jobs\SendCoarriWebhookJob;
use App\Jobs\TriggerBarrierGateJob;
use App\Models\IntegrationLog;
use App\Models\Ticket;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use RuntimeException;
use Tests\TestCase;

class SmartGateApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_can_create_list_filter_and_view_ticket(): void
    {
        $invalid = $this->postJson('/api/tickets', [
            'container_number' => 'X',
            'plate_number' => '',
            'driver_name' => 'A',
        ]);
        $invalid->assertStatus(422)
            ->assertJsonValidationErrors(['container_number', 'plate_number', 'driver_name']);

        $created = $this->postJson('/api/tickets', [
            'container_number' => 'mscu1234567',
            'plate_number' => 'b 9021 tyx',
            'driver_name' => 'Budi Santoso',
            'cargo_type' => 'fcl 40ft',
            'notes' => 'Test muatan',
        ]);

        $created->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('code', 'TICKET_CREATED')
            ->assertJsonPath('data.container_number', 'MSCU1234567')
            ->assertJsonPath('data.plate_number', 'B 9021 TYX')
            ->assertJsonPath('data.status', Ticket::STATUS_PENDING);

        $ticketId = $created->json('data.id');
        $ticketCode = $created->json('data.ticket_code');

        $this->assertStringStartsWith('SGI-', $ticketCode);

        $list = $this->getJson('/api/tickets?status=PENDING&search=MSCU1234567');
        $list->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.stats.pending_tickets', 1);

        $detail = $this->getJson("/api/tickets/{$ticketId}");
        $detail->assertOk()
            ->assertJsonPath('data.ticket_code', $ticketCode);
    }

    public function test_gate_scan_succeeds_once_and_rejects_double_scan_with_conflict(): void
    {
        Queue::fake();

        $ticket = Ticket::create([
            'ticket_code' => 'SGI-20261214-TEST01',
            'container_number' => 'TEMU1122334',
            'plate_number' => 'B 1234 ABC',
            'driver_name' => 'Slamet Riyadi',
            'status' => Ticket::STATUS_PENDING,
        ]);

        $firstScan = $this->postJson('/api/gate/scan', [
            'ticket_code' => 'sgi-20261214-test01',
            'gate_lane' => 'GATE-IN-02',
            'scan_method' => 'CAMERA',
        ]);

        $firstScan->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('code', 'SCANNED_IN')
            ->assertJsonPath('data.ticket.status', Ticket::STATUS_SCANNED_IN)
            ->assertJsonPath('data.ticket.gate_lane', 'GATE-IN-02')
            ->assertJsonPath('data.ticket.scan_method', 'CAMERA');

        Queue::assertPushed(SendCoarriWebhookJob::class, 1);
        Queue::assertPushed(TriggerBarrierGateJob::class, 1);
        $this->assertDatabaseCount('integration_logs', 2);

        $secondScan = $this->postJson('/api/gate/scan', [
            'ticket_code' => 'SGI-20261214-TEST01',
        ]);

        $secondScan->assertStatus(409)
            ->assertJsonPath('success', false)
            ->assertJsonPath('code', 'ALREADY_SCANNED');

        Queue::assertPushed(SendCoarriWebhookJob::class, 1);
        Queue::assertPushed(TriggerBarrierGateJob::class, 1);
    }

    public function test_gate_scan_returns_404_for_unknown_ticket(): void
    {
        $response = $this->postJson('/api/gate/scan', [
            'ticket_code' => 'SGI-NOT-FOUND',
        ]);

        $response->assertStatus(404)
            ->assertJsonPath('success', false)
            ->assertJsonPath('code', 'TICKET_NOT_FOUND');
    }

    public function test_coarri_webhook_job_logs_retry_and_success(): void
    {
        $ticket = Ticket::create([
            'ticket_code' => 'SGI-20261214-LOG001',
            'container_number' => 'OOLU9988776',
            'plate_number' => 'B 5555 XYZ',
            'driver_name' => 'Hendra',
            'status' => Ticket::STATUS_SCANNED_IN,
            'scanned_in_at' => now(),
        ]);

        $log = IntegrationLog::create([
            'ticket_id' => $ticket->id,
            'correlation_id' => 'corr-retry-test-01',
            'service_name' => IntegrationLog::SERVICE_COARRI,
            'endpoint' => 'http://mock.test/api/mock/coarri',
            'request_payload' => ['ticket_code' => $ticket->ticket_code],
            'status' => IntegrationLog::STATUS_QUEUED,
            'retry_count' => 0,
        ]);

        Http::fake([
            'mock.test/*' => Http::sequence()
                ->push(['acknowledged' => false, 'error' => 'Temporary outage'], 503)
                ->push(['acknowledged' => true, 'reference_id' => 'COARRI-999'], 200),
        ]);

        // Attempt 1 fails and marks status RETRYING
        $jobAttempt1 = new class($log->id) extends SendCoarriWebhookJob {
            public function attempts(): int
            {
                return 1;
            }
        };

        try {
            $jobAttempt1->handle();
            $this->fail('Expected RuntimeException on HTTP 503');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('503', $e->getMessage());
        }

        $log->refresh();
        $this->assertSame(IntegrationLog::STATUS_RETRYING, $log->status);
        $this->assertSame(503, $log->http_status);
        $this->assertSame(0, $log->retry_count);

        // Attempt 2 succeeds and increments retry_count
        $jobAttempt2 = new class($log->id) extends SendCoarriWebhookJob {
            public function attempts(): int
            {
                return 2;
            }
        };

        $jobAttempt2->handle();

        $log->refresh();
        $this->assertSame(IntegrationLog::STATUS_SUCCESS, $log->status);
        $this->assertSame(200, $log->http_status);
        $this->assertSame(1, $log->retry_count);
        $this->assertSame('COARRI-999', $log->response_payload['reference_id']);

        $logsApi = $this->getJson('/api/integration-logs?service_name=COARRI_WEBHOOK');
        $logsApi->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.status', IntegrationLog::STATUS_SUCCESS);
    }

    public function test_gate_pass_pdf_download_generates_valid_pdf_with_qr_code(): void
    {
        $ticket = Ticket::create([
            'ticket_code' => 'SGI-20261214-PDF001',
            'container_number' => 'MAEU7654321',
            'plate_number' => 'B 7777 DEF',
            'driver_name' => 'Joko Susilo',
            'cargo_type' => 'FCL 40FT',
            'status' => Ticket::STATUS_PENDING,
        ]);

        $response = $this->get("/api/tickets/{$ticket->id}/gate-pass");

        $response->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $response->headers->get('Content-Type'));
        $this->assertStringStartsWith('%PDF-', $response->getContent());
        $this->assertGreaterThan(1500, strlen($response->getContent()));
    }

    public function test_barrier_gate_job_and_mock_endpoints_work_as_expected(): void
    {
        $ticket = Ticket::create([
            'ticket_code' => 'SGI-20261214-MOCK01',
            'container_number' => 'COSU1234567',
            'plate_number' => 'B 3333 MNO',
            'driver_name' => 'Dedi Kurniawan',
            'status' => Ticket::STATUS_SCANNED_IN,
            'gate_lane' => 'GATE-IN-01',
            'scanned_in_at' => now(),
        ]);

        $barrierLog = IntegrationLog::create([
            'ticket_id' => $ticket->id,
            'correlation_id' => 'corr-barrier-01',
            'service_name' => IntegrationLog::SERVICE_BARRIER_GATE,
            'endpoint' => 'http://mock.test/api/mock/barrier-gate',
            'request_payload' => [
                'command' => 'OPEN_BARRIER',
                'gate_lane' => 'GATE-IN-01',
                'ticket_code' => $ticket->ticket_code,
            ],
            'status' => IntegrationLog::STATUS_QUEUED,
            'retry_count' => 0,
        ]);

        Http::fake([
            'mock.test/*' => Http::response([
                'gate_status' => 'OPENED',
                'barrier_arm' => 'UP',
            ], 200),
        ]);

        $job = new TriggerBarrierGateJob($barrierLog->id);
        $job->handle();

        $barrierLog->refresh();
        $this->assertSame(IntegrationLog::STATUS_SUCCESS, $barrierLog->status);
        $this->assertSame('OPENED', $barrierLog->response_payload['gate_status']);

        // Verify mock receiver endpoints directly
        $this->postJson('/api/mock/coarri', [
            'ticket_code' => $ticket->ticket_code,
            'notes' => 'SIMULATE_RETRY',
        ], ['X-Retry-Attempt' => '1'])->assertStatus(503);

        $this->postJson('/api/mock/coarri', [
            'ticket_code' => $ticket->ticket_code,
            'notes' => 'SIMULATE_RETRY',
        ], ['X-Retry-Attempt' => '2'])->assertOk()->assertJsonPath('acknowledged', true);

        $this->postJson('/api/mock/barrier-gate', [
            'ticket_code' => $ticket->ticket_code,
            'gate_lane' => 'GATE-IN-01',
        ])->assertOk()->assertJsonPath('gate_status', 'OPENED');
    }
}
