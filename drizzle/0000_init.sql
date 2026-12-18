CREATE TABLE `game_players` (
	`game_id` text NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`team` text NOT NULL,
	`points` integer NOT NULL,
	PRIMARY KEY(`game_id`, `user_id`)
);
--> statement-breakpoint
CREATE INDEX `game_players_user_idx` ON `game_players` (`user_id`);--> statement-breakpoint
CREATE TABLE `games` (
	`id` text PRIMARY KEY NOT NULL,
	`org_id` text NOT NULL,
	`room_code` text NOT NULL,
	`host_id` text NOT NULL,
	`host_name` text NOT NULL,
	`played_at` text NOT NULL,
	`rounds` integer NOT NULL,
	`team_a_score` integer NOT NULL,
	`team_b_score` integer NOT NULL,
	`winner` text NOT NULL,
	`best_a` text,
	`best_b` text
);
--> statement-breakpoint
CREATE TABLE `practice_sessions` (
	`user_id` text PRIMARY KEY NOT NULL,
	`question_id` text NOT NULL,
	`categories` text NOT NULL,
	`revealed` text NOT NULL,
	`mistakes` integer DEFAULT 0 NOT NULL,
	`score` integer DEFAULT 0 NOT NULL,
	`updated_at` text DEFAULT (current_timestamp) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `questions` (
	`id` text PRIMARY KEY NOT NULL,
	`org_id` text,
	`author_id` text,
	`visibility` text NOT NULL,
	`category` text NOT NULL,
	`prompt` text NOT NULL,
	`answers` text NOT NULL,
	`created_at` text DEFAULT (current_timestamp) NOT NULL,
	`updated_at` text DEFAULT (current_timestamp) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `questions_org_idx` ON `questions` (`org_id`,`visibility`);--> statement-breakpoint
CREATE INDEX `questions_author_idx` ON `questions` (`author_id`);--> statement-breakpoint
CREATE TABLE `rooms` (
	`code` text PRIMARY KEY NOT NULL,
	`org_id` text NOT NULL,
	`host_id` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`game_id` text,
	`created_at` text DEFAULT (current_timestamp) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`org_id` text NOT NULL,
	`email` text NOT NULL,
	`created_at` text DEFAULT (current_timestamp) NOT NULL
);
