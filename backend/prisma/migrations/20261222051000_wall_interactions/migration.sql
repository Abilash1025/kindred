ALTER TABLE `perspective_questions` ADD COLUMN `poll` JSON NULL;

CREATE TABLE `wall_reactions` (
  `user_id` INTEGER NOT NULL,
  `kind` VARCHAR(12) NOT NULL,
  `target` CHAR(36) NOT NULL,
  `emotion` VARCHAR(16) NOT NULL,
  PRIMARY KEY (`user_id`, `kind`, `target`),
  INDEX `wall_reactions_kind_target_idx` (`kind`, `target`),
  CONSTRAINT `wall_reactions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `anonymous_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `poll_votes` (
  `user_id` INTEGER NOT NULL,
  `question_id` INTEGER NOT NULL,
  `choices` INTEGER NOT NULL,
  PRIMARY KEY (`question_id`, `user_id`),
  INDEX `poll_votes_user_id_idx` (`user_id`),
  CONSTRAINT `poll_votes_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `anonymous_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `poll_votes_question_id_fkey` FOREIGN KEY (`question_id`) REFERENCES `perspective_questions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;