ALTER TABLE `users` ADD `student_id` text;--> statement-breakpoint
UPDATE `users` SET `student_id` = 'MEDAR-' || printf('%04d', `id`) WHERE `student_id` IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `users_student_id_idx` ON `users` (`student_id`);
