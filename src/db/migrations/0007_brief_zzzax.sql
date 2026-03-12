CREATE TYPE "public"."subscription_type" AS ENUM('B2C', 'B2B');--> statement-breakpoint
CREATE TABLE "device_rma" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"device_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"vendor_reference" varchar(255),
	"returned_by" varchar(255) NOT NULL,
	"rma_date" timestamp NOT NULL,
	"resolved_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "devices" ADD COLUMN "msisdn" varchar(50);--> statement-breakpoint
ALTER TABLE "dispatches" ADD COLUMN "installation_date" timestamp;--> statement-breakpoint
ALTER TABLE "dispatches" ADD COLUMN "subscription_type" "subscription_type";--> statement-breakpoint
ALTER TABLE "dispatches" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "device_rma" ADD CONSTRAINT "device_rma_device_id_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "device_rma_device_id_idx" ON "device_rma" USING btree ("device_id");