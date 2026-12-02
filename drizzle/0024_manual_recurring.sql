CREATE TABLE `recurring_skips` (
	`recurring_rule_id` integer NOT NULL,
	`occurrence_date` integer NOT NULL,
	PRIMARY KEY(`recurring_rule_id`, `occurrence_date`),
	FOREIGN KEY (`recurring_rule_id`) REFERENCES `recurring_rules`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `recurring_rules` ADD `manual_override` integer;--> statement-breakpoint
ALTER TABLE `settings` ADD `recurring_manual_global` integer DEFAULT false NOT NULL;