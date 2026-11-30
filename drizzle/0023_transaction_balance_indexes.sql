DROP INDEX `transactions_account_id_idx`;--> statement-breakpoint
CREATE INDEX `transactions_account_date_idx` ON `transactions` (`account_id`,`date`);--> statement-breakpoint
CREATE INDEX `transactions_to_account_date_idx` ON `transactions` (`to_account_id`,`date`);