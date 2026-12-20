CREATE TABLE `water_containers` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`capacity_ml` integer NOT NULL,
	`is_default` integer NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `water_containers_one_default_per_user` ON `water_containers` (`user_id`) WHERE "water_containers"."is_default" = 1;--> statement-breakpoint
CREATE UNIQUE INDEX `water_containers_userId_name_unique` ON `water_containers` (`user_id`,`name`);--> statement-breakpoint
CREATE TABLE `water_logs` (
	`id` text NOT NULL,
	`user_id` text NOT NULL,
	`amount_ml` integer NOT NULL,
	`logged_at` text NOT NULL,
	`date` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `water_logs_user_id_date_idx` ON `water_logs` (`user_id`,`date`);--> statement-breakpoint
ALTER TABLE `users` ADD `water_enabled` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `water_target_ml` integer;--> statement-breakpoint
ALTER TABLE `users` ADD `water_stop_time` text;