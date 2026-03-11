ALTER TYPE "asset_type" ADD VALUE 'DASH_CAM';
ALTER TYPE "asset_type" ADD VALUE 'SD_CARD';
ALTER TYPE "asset_type" ADD VALUE 'PANIC_BUTTON';
ALTER TYPE "asset_type" ADD VALUE 'FUEL_SENSOR';

CREATE TABLE IF NOT EXISTS "device_relationships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"primary_device_id" uuid NOT NULL,
	"linked_device_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

DO $$ BEGIN
 ALTER TABLE "device_relationships" ADD CONSTRAINT "device_relationships_primary_device_id_devices_id_fk" FOREIGN KEY ("primary_device_id") REFERENCES "public"."devices"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "device_relationships" ADD CONSTRAINT "device_relationships_linked_device_id_devices_id_fk" FOREIGN KEY ("linked_device_id") REFERENCES "public"."devices"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

CREATE INDEX IF NOT EXISTS "device_relationships_primary_device_id_idx" ON "device_relationships" USING btree ("primary_device_id");
CREATE INDEX IF NOT EXISTS "device_relationships_linked_device_id_idx" ON "device_relationships" USING btree ("linked_device_id");
CREATE INDEX IF NOT EXISTS "device_relationships_unique_idx" ON "device_relationships" USING btree ("primary_device_id","linked_device_id");
