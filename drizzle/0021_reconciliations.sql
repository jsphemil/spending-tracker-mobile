CREATE TABLE `reconciliations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`account_id` integer NOT NULL,
	`as_of_date` integer NOT NULL,
	`actual_balance_minor` integer NOT NULL,
	`app_balance_minor` integer NOT NULL,
	`transaction_id` integer,
	`adjustment_type` text,
	`adjustment_amount_minor` integer,
	`adjustment_date` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`transaction_id`) REFERENCES `transactions`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `reconciliations_account_id_idx` ON `reconciliations` (`account_id`);--> statement-breakpoint
ALTER TABLE `settings` ADD `reconcile_reminder_enabled` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `settings` ADD `reconcile_reminder_days_before` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `settings` ADD `reconcile_reminder_time` text DEFAULT '20:00' NOT NULL;