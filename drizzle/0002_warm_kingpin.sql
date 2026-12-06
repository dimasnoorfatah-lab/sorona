CREATE TABLE `music_releases` (
	`id` int AUTO_INCREMENT NOT NULL,
	`creatorUserId` int NOT NULL,
	`title` varchar(160) NOT NULL,
	`artistName` varchar(160) NOT NULL,
	`genre` varchar(80) NOT NULL,
	`releaseDate` varchar(10) NOT NULL,
	`status` enum('draft','published') NOT NULL DEFAULT 'draft',
	`audioKey` varchar(512) NOT NULL,
	`audioContentType` varchar(100) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`publishedAt` timestamp,
	CONSTRAINT `music_releases_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `music_releases` ADD CONSTRAINT `music_releases_creatorUserId_users_id_fk` FOREIGN KEY (`creatorUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;