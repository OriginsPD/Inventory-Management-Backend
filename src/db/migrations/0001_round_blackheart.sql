CREATE TYPE "public"."asset_type" AS ENUM('TRACKER', 'SIM', 'PERIPHERAL');--> statement-breakpoint
ALTER TABLE "devices" DROP CONSTRAINT "devices_imei_unique";--> statement-breakpoint
ALTER TABLE "device_damage" DROP CONSTRAINT "device_damage_device_id_devices_id_fk";
--> statement-breakpoint
ALTER TABLE "device_replacements" DROP CONSTRAINT "device_replacements_old_device_id_devices_id_fk";
--> statement-breakpoint
ALTER TABLE "device_replacements" DROP CONSTRAINT "device_replacements_new_device_id_devices_id_fk";
--> statement-breakpoint
ALTER TABLE "device_testing" DROP CONSTRAINT "device_testing_device_id_devices_id_fk";
--> statement-breakpoint
ALTER TABLE "devices" DROP CONSTRAINT "devices_model_id_device_models_id_fk";
--> statement-breakpoint
ALTER TABLE "dispatch_items" DROP CONSTRAINT "dispatch_items_dispatch_id_dispatches_id_fk";
--> statement-breakpoint
ALTER TABLE "dispatch_items" DROP CONSTRAINT "dispatch_items_device_id_devices_id_fk";
--> statement-breakpoint
ALTER TABLE "dispatches" DROP CONSTRAINT "dispatches_device_id_devices_id_fk";
--> statement-breakpoint
ALTER TABLE "dispatches" DROP CONSTRAINT "dispatches_customer_id_customers_id_fk";
--> statement-breakpoint
ALTER TABLE "promotions" DROP CONSTRAINT "promotions_device_id_devices_id_fk";
--> statement-breakpoint
ALTER TABLE "stock_refills" DROP CONSTRAINT "stock_refills_model_id_device_models_id_fk";
--> statement-breakpoint
ALTER TABLE "audit_logs" ALTER COLUMN "entity_name" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "audit_logs" ALTER COLUMN "entity_id" SET DATA TYPE varchar(255);--> statement-breakpoint
ALTER TABLE "audit_logs" ALTER COLUMN "action" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "audit_logs" ALTER COLUMN "performed_by" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "device_models" ADD COLUMN "asset_type" "asset_type" DEFAULT 'TRACKER' NOT NULL;--> statement-breakpoint
ALTER TABLE "device_models" ADD COLUMN "min_stock" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "devices" ADD COLUMN "identifier" varchar(255) NOT NULL;--> statement-breakpoint
ALTER TABLE "devices" ADD COLUMN "carrier" varchar(255);--> statement-breakpoint
ALTER TABLE "devices" ADD COLUMN "activation_date" timestamp;--> statement-breakpoint
ALTER TABLE "devices" ADD COLUMN "plan_expiry_date" timestamp;--> statement-breakpoint
ALTER TABLE "device_damage" ADD CONSTRAINT "device_damage_device_id_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "device_replacements" ADD CONSTRAINT "device_replacements_old_device_id_devices_id_fk" FOREIGN KEY ("old_device_id") REFERENCES "public"."devices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "device_replacements" ADD CONSTRAINT "device_replacements_new_device_id_devices_id_fk" FOREIGN KEY ("new_device_id") REFERENCES "public"."devices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "device_testing" ADD CONSTRAINT "device_testing_device_id_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_model_id_device_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."device_models"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dispatch_items" ADD CONSTRAINT "dispatch_items_dispatch_id_dispatches_id_fk" FOREIGN KEY ("dispatch_id") REFERENCES "public"."dispatches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dispatch_items" ADD CONSTRAINT "dispatch_items_device_id_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dispatches" ADD CONSTRAINT "dispatches_device_id_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dispatches" ADD CONSTRAINT "dispatches_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_device_id_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_refills" ADD CONSTRAINT "stock_refills_model_id_device_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."device_models"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_logs_entity_name_idx" ON "audit_logs" USING btree ("entity_name");--> statement-breakpoint
CREATE INDEX "audit_logs_entity_id_idx" ON "audit_logs" USING btree ("entity_id");--> statement-breakpoint
CREATE INDEX "device_damage_device_id_idx" ON "device_damage" USING btree ("device_id");--> statement-breakpoint
CREATE INDEX "device_replacements_old_device_id_idx" ON "device_replacements" USING btree ("old_device_id");--> statement-breakpoint
CREATE INDEX "device_replacements_new_device_id_idx" ON "device_replacements" USING btree ("new_device_id");--> statement-breakpoint
CREATE INDEX "device_testing_device_id_idx" ON "device_testing" USING btree ("device_id");--> statement-breakpoint
CREATE INDEX "devices_model_id_idx" ON "devices" USING btree ("model_id");--> statement-breakpoint
CREATE INDEX "devices_status_idx" ON "devices" USING btree ("status");--> statement-breakpoint
CREATE INDEX "dispatch_items_dispatch_id_idx" ON "dispatch_items" USING btree ("dispatch_id");--> statement-breakpoint
CREATE INDEX "dispatch_items_device_id_idx" ON "dispatch_items" USING btree ("device_id");--> statement-breakpoint
CREATE INDEX "dispatches_device_id_idx" ON "dispatches" USING btree ("device_id");--> statement-breakpoint
CREATE INDEX "dispatches_customer_id_idx" ON "dispatches" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "promotions_device_id_idx" ON "promotions" USING btree ("device_id");--> statement-breakpoint
CREATE INDEX "stock_refills_model_id_idx" ON "stock_refills" USING btree ("model_id");--> statement-breakpoint
ALTER TABLE "devices" DROP COLUMN "imei";--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_identifier_unique" UNIQUE("identifier");