<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tickets', function (Blueprint $table) {
            $table->id();
            $table->string('ticket_code', 64)->unique();
            $table->string('container_number', 32)->index();
            $table->string('plate_number', 32);
            $table->string('driver_name', 120);
            $table->string('cargo_type', 64)->nullable();
            $table->text('notes')->nullable();
            $table->string('status', 24)->default('PENDING')->index();
            $table->string('gate_lane', 32)->nullable();
            $table->timestamp('scanned_in_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tickets');
    }
};
