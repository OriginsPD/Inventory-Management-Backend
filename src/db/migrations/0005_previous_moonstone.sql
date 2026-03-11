ALTER TYPE "public"."asset_type" ADD VALUE 'DASH_CAM';--> statement-breakpoint
ALTER TYPE "public"."asset_type" ADD VALUE 'SD_CARD';--> statement-breakpoint
ALTER TYPE "public"."asset_type" ADD VALUE 'PANIC_BUTTON';--> statement-breakpoint
ALTER TYPE "public"."asset_type" ADD VALUE 'FUEL_SENSOR';--> statement-breakpoint
ALTER TYPE "public"."asset_type" ADD VALUE 'KEYFOB';--> statement-breakpoint
ALTER TYPE "public"."asset_type" ADD VALUE 'TRAVEL_ADAPTER';--> statement-breakpoint
ALTER TYPE "public"."device_status" ADD VALUE 'RMA';--> statement-breakpoint
CREATE TABLE "device_relationships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"primary_device_id" uuid NOT NULL,
	"linked_device_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "device_testing" ALTER COLUMN "result" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "devices" ADD COLUMN "firmware_version" varchar(100);--> statement-breakpoint
ALTER TABLE "devices" ADD COLUMN "hardware_revision" varchar(100);--> statement-breakpoint
ALTER TABLE "devices" ADD COLUMN "paired_device_id" uuid;--> statement-breakpoint
ALTER TABLE "device_relationships" ADD CONSTRAINT "device_relationships_primary_device_id_devices_id_fk" FOREIGN KEY ("primary_device_id") REFERENCES "public"."devices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "device_relationships" ADD CONSTRAINT "device_relationships_linked_device_id_devices_id_fk" FOREIGN KEY ("linked_device_id") REFERENCES "public"."devices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "device_relationships_primary_device_id_idx" ON "device_relationships" USING btree ("primary_device_id");--> statement-breakpoint
CREATE INDEX "device_relationships_linked_device_id_idx" ON "device_relationships" USING btree ("linked_device_id");--> statement-breakpoint
CREATE INDEX "device_relationships_unique_idx" ON "device_relationships" USING btree ("primary_device_id","linked_device_id");--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_paired_device_id_devices_id_fk" FOREIGN KEY ("paired_device_id") REFERENCES "public"."devices"("id") ON DELETE set null ON UPDATE no action;