ALTER TABLE "devices" ADD COLUMN "paired_device_id" uuid;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "devices" ADD CONSTRAINT "devices_paired_device_id_devices_id_fk" FOREIGN KEY ("paired_device_id") REFERENCES "public"."devices"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
