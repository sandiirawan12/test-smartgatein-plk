<?php

namespace App\Jobs;

use App\Models\IntegrationLog;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Http\Client\Response;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Http;
use RuntimeException;
use Throwable;

abstract class AbstractGateIntegrationJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public function __construct(public readonly int $integrationLogId)
    {
    }

    /**
     * @return array<int, int>
     */
    public function backoff(): array
    {
        return config('smartgate.retry_backoff', [2, 5, 10]);
    }

    public function handle(): void
    {
        $log = IntegrationLog::find($this->integrationLogId);
        if (! $log) {
            return;
        }

        $attempt = max(1, $this->attempts());
        $retryCount = $attempt - 1;
        $timeout = (int) config('smartgate.webhook_timeout', 5);
        $failureRecorded = false;

        try {
            $response = Http::timeout($timeout)
                ->acceptJson()
                ->withHeaders([
                    'X-Correlation-Id' => $log->correlation_id,
                    'X-Retry-Attempt' => (string) $attempt,
                    'X-Integration-Service' => $log->service_name,
                ])
                ->post($log->endpoint, $log->request_payload);

            if ($response->successful()) {
                $log->update([
                    'http_status' => $response->status(),
                    'response_payload' => $this->decodeResponse($response),
                    'status' => IntegrationLog::STATUS_SUCCESS,
                    'retry_count' => $retryCount,
                    'error_message' => null,
                    'processed_at' => now(),
                ]);

                return;
            }

            $message = sprintf(
                '%s endpoint returned HTTP %d',
                $log->service_name,
                $response->status()
            );

            $this->recordAttemptFailure(
                $log,
                $attempt,
                $response->status(),
                $this->decodeResponse($response),
                $message
            );
            $failureRecorded = true;

            throw new RuntimeException($message);
        } catch (Throwable $exception) {
            if (! $failureRecorded) {
                $this->recordAttemptFailure(
                    $log,
                    $attempt,
                    null,
                    ['exception' => $exception->getMessage()],
                    $exception->getMessage()
                );
            }

            throw $exception;
        }
    }

    public function failed(Throwable $exception): void
    {
        $log = IntegrationLog::find($this->integrationLogId);
        if (! $log) {
            return;
        }

        $log->update([
            'status' => IntegrationLog::STATUS_FAILED,
            'retry_count' => max($log->retry_count, $this->tries - 1),
            'error_message' => $exception->getMessage(),
            'processed_at' => now(),
        ]);
    }

    private function recordAttemptFailure(
        IntegrationLog $log,
        int $attempt,
        ?int $httpStatus,
        array $responsePayload,
        string $message
    ): void {
        $willRetry = $attempt < $this->tries;

        $log->update([
            'http_status' => $httpStatus,
            'response_payload' => $responsePayload,
            'status' => $willRetry ? IntegrationLog::STATUS_RETRYING : IntegrationLog::STATUS_FAILED,
            'retry_count' => $attempt - 1,
            'error_message' => $message,
            'processed_at' => now(),
        ]);
    }

    private function decodeResponse(Response $response): array
    {
        $json = $response->json();
        if (is_array($json)) {
            return $json;
        }

        return ['raw_body' => mb_substr($response->body(), 0, 1000)];
    }
}
