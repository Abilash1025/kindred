-- CreateTable
CREATE TABLE `anonymous_users` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `public_id` CHAR(36) NOT NULL,
    `status` ENUM('ACTIVE', 'RESTRICTED', 'DELETED') NOT NULL DEFAULT 'ACTIVE',
    `preferred_region` VARCHAR(80) NULL,
    `waiting_for_letter` BOOLEAN NOT NULL DEFAULT false,
    `waiting_letter_category` ENUM('LIFE', 'HOPE', 'GRATITUDE', 'REFLECTION', 'COURAGE', 'HEALING', 'EVERYDAY', 'OTHER') NULL,
    `waiting_letter_country` VARCHAR(8) NULL,
    `last_seen_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `anonymous_users_public_id_key`(`public_id`),
    INDEX `anonymous_users_status_waiting_for_letter_idx`(`status`, `waiting_for_letter`),
    INDEX `anonymous_users_last_seen_at_idx`(`last_seen_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `anonymous_sessions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `public_id` CHAR(36) NOT NULL,
    `anonymous_user_id` INTEGER NOT NULL,
    `token_hash` CHAR(64) NOT NULL,
    `csrf_secret` CHAR(64) NOT NULL,
    `user_agent_hash` CHAR(64) NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `revoked_at` DATETIME(3) NULL,
    `last_active_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `anonymous_sessions_public_id_key`(`public_id`),
    UNIQUE INDEX `anonymous_sessions_token_hash_key`(`token_hash`),
    INDEX `anonymous_sessions_anonymous_user_id_revoked_at_idx`(`anonymous_user_id`, `revoked_at`),
    INDEX `anonymous_sessions_expires_at_idx`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `recovery_tokens` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `public_id` CHAR(36) NOT NULL,
    `anonymous_user_id` INTEGER NOT NULL,
    `token_hash` CHAR(64) NOT NULL,
    `hint_last_four` VARCHAR(8) NOT NULL,
    `expires_at` DATETIME(3) NULL,
    `used_at` DATETIME(3) NULL,
    `revoked_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `recovery_tokens_public_id_key`(`public_id`),
    UNIQUE INDEX `recovery_tokens_token_hash_key`(`token_hash`),
    INDEX `recovery_tokens_anonymous_user_id_revoked_at_used_at_idx`(`anonymous_user_id`, `revoked_at`, `used_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `letters` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `public_id` CHAR(36) NOT NULL,
    `author_id` INTEGER NOT NULL,
    `title` VARCHAR(140) NOT NULL,
    `content` TEXT NOT NULL,
    `category` ENUM('LIFE', 'HOPE', 'GRATITUDE', 'REFLECTION', 'COURAGE', 'HEALING', 'EVERYDAY', 'OTHER') NOT NULL,
    `visibility` ENUM('PRIVATE', 'PUBLIC') NOT NULL DEFAULT 'PRIVATE',
    `origin_country` VARCHAR(8) NULL,
    `country_preference` VARCHAR(8) NULL,
    `status` ENUM('PENDING_DELIVERY', 'DELIVERED', 'PUBLISHED', 'HELD_MODERATION', 'REMOVED') NOT NULL DEFAULT 'PENDING_DELIVERY',
    `moderation_status` ENUM('APPROVED', 'FLAGGED', 'REJECTED') NOT NULL DEFAULT 'APPROVED',
    `allow_replies` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `letters_public_id_key`(`public_id`),
    INDEX `letters_visibility_status_moderation_status_created_at_idx`(`visibility`, `status`, `moderation_status`, `created_at`),
    INDEX `letters_category_visibility_country_preference_idx`(`category`, `visibility`, `country_preference`),
    INDEX `letters_author_id_created_at_idx`(`author_id`, `created_at`),
    INDEX `letters_deleted_at_idx`(`deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `letter_deliveries` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `public_id` CHAR(36) NOT NULL,
    `letter_id` INTEGER NOT NULL,
    `recipient_user_id` INTEGER NOT NULL,
    `delivered_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `opened_at` DATETIME(3) NULL,
    `status` ENUM('DELIVERED', 'READ', 'ARCHIVED') NOT NULL DEFAULT 'DELIVERED',

    UNIQUE INDEX `letter_deliveries_public_id_key`(`public_id`),
    INDEX `letter_deliveries_recipient_user_id_delivered_at_idx`(`recipient_user_id`, `delivered_at`),
    UNIQUE INDEX `letter_deliveries_letter_id_recipient_user_id_key`(`letter_id`, `recipient_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `letter_replies` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `public_id` CHAR(36) NOT NULL,
    `letter_id` INTEGER NOT NULL,
    `author_id` INTEGER NOT NULL,
    `recipient_user_id` INTEGER NOT NULL,
    `parent_reply_id` INTEGER NULL,
    `content` TEXT NOT NULL,
    `moderation_status` ENUM('APPROVED', 'FLAGGED', 'REJECTED') NOT NULL DEFAULT 'APPROVED',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `letter_replies_public_id_key`(`public_id`),
    INDEX `letter_replies_letter_id_created_at_idx`(`letter_id`, `created_at`),
    INDEX `letter_replies_author_id_idx`(`author_id`),
    INDEX `letter_replies_recipient_user_id_idx`(`recipient_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `perspective_questions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `public_id` CHAR(36) NOT NULL,
    `author_id` INTEGER NOT NULL,
    `title` VARCHAR(180) NOT NULL,
    `context` TEXT NULL,
    `category` ENUM('CULTURE', 'EDUCATION', 'RELATIONSHIPS', 'LIFESTYLE', 'CAREER', 'TRAVEL', 'PERSONAL_DEVELOPMENT') NOT NULL,
    `country_preference` VARCHAR(8) NULL,
    `origin_country` VARCHAR(8) NULL,
    `moderation_status` ENUM('APPROVED', 'FLAGGED', 'REJECTED') NOT NULL DEFAULT 'APPROVED',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `perspective_questions_public_id_key`(`public_id`),
    INDEX `perspective_questions_category_moderation_status_created_at_idx`(`category`, `moderation_status`, `created_at`),
    INDEX `perspective_questions_country_preference_created_at_idx`(`country_preference`, `created_at`),
    INDEX `perspective_questions_author_id_created_at_idx`(`author_id`, `created_at`),
    INDEX `perspective_questions_deleted_at_idx`(`deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `perspective_answers` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `public_id` CHAR(36) NOT NULL,
    `question_id` INTEGER NOT NULL,
    `author_id` INTEGER NOT NULL,
    `content` TEXT NOT NULL,
    `author_country` VARCHAR(8) NULL,
    `is_appreciated_by_author` BOOLEAN NOT NULL DEFAULT false,
    `appreciated_at` DATETIME(3) NULL,
    `appreciation_note` VARCHAR(240) NULL,
    `moderation_status` ENUM('APPROVED', 'FLAGGED', 'REJECTED') NOT NULL DEFAULT 'APPROVED',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `perspective_answers_public_id_key`(`public_id`),
    INDEX `perspective_answers_question_id_moderation_status_created_at_idx`(`question_id`, `moderation_status`, `created_at`),
    INDEX `perspective_answers_author_id_created_at_idx`(`author_id`, `created_at`),
    INDEX `perspective_answers_deleted_at_idx`(`deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `kindness_requests` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `public_id` CHAR(36) NOT NULL,
    `requester_id` INTEGER NOT NULL,
    `category` ENUM('DIFFICULT_DAY', 'MOTIVATION', 'FUTURE_UNCERTAINTY', 'ACHIEVEMENT', 'GENERAL_ENCOURAGEMENT', 'SURPRISE_ME') NOT NULL,
    `prompt_note` VARCHAR(400) NULL,
    `status` ENUM('OPEN', 'MATCHED', 'CLOSED') NOT NULL DEFAULT 'OPEN',
    `moderation_status` ENUM('APPROVED', 'FLAGGED', 'REJECTED') NOT NULL DEFAULT 'APPROVED',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `kindness_requests_public_id_key`(`public_id`),
    INDEX `kindness_requests_status_category_moderation_status_created__idx`(`status`, `category`, `moderation_status`, `created_at`),
    INDEX `kindness_requests_requester_id_created_at_idx`(`requester_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `kindness_messages` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `public_id` CHAR(36) NOT NULL,
    `sender_id` INTEGER NOT NULL,
    `recipient_id` INTEGER NULL,
    `kindness_request_id` INTEGER NULL,
    `category` ENUM('DIFFICULT_DAY', 'MOTIVATION', 'FUTURE_UNCERTAINTY', 'ACHIEVEMENT', 'GENERAL_ENCOURAGEMENT', 'SURPRISE_ME') NOT NULL,
    `content` TEXT NOT NULL,
    `status` ENUM('QUEUED', 'DELIVERED', 'APPRECIATED', 'REMOVED') NOT NULL DEFAULT 'QUEUED',
    `appreciation_type` ENUM('MADE_ME_SMILE', 'NEEDED_THIS_TODAY', 'THANK_YOU_STRANGER', 'APPRECIATE_YOUR_WORDS') NULL,
    `appreciated_at` DATETIME(3) NULL,
    `moderation_status` ENUM('APPROVED', 'FLAGGED', 'REJECTED') NOT NULL DEFAULT 'APPROVED',
    `delivered_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `kindness_messages_public_id_key`(`public_id`),
    INDEX `kindness_messages_status_category_moderation_status_created__idx`(`status`, `category`, `moderation_status`, `created_at`),
    INDEX `kindness_messages_sender_id_created_at_idx`(`sender_id`, `created_at`),
    INDEX `kindness_messages_recipient_id_delivered_at_idx`(`recipient_id`, `delivered_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `conversations` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `public_id` CHAR(36) NOT NULL,
    `source_type` ENUM('LETTER', 'PERSPECTIVE') NOT NULL,
    `source_letter_id` INTEGER NULL,
    `source_question_id` INTEGER NULL,
    `source_answer_id` INTEGER NULL,
    `initiated_by_id` INTEGER NOT NULL,
    `status` ENUM('PENDING_CONSENT', 'ACTIVE', 'DECLINED', 'CLOSED') NOT NULL DEFAULT 'PENDING_CONSENT',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `closed_at` DATETIME(3) NULL,

    UNIQUE INDEX `conversations_public_id_key`(`public_id`),
    INDEX `conversations_status_updated_at_idx`(`status`, `updated_at`),
    INDEX `conversations_source_letter_id_idx`(`source_letter_id`),
    INDEX `conversations_source_question_id_idx`(`source_question_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `conversation_participants` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `conversation_id` INTEGER NOT NULL,
    `anonymous_user_id` INTEGER NOT NULL,
    `alias` VARCHAR(48) NOT NULL,
    `consent_status` ENUM('PENDING', 'ACCEPTED', 'DECLINED') NOT NULL DEFAULT 'PENDING',
    `consented_at` DATETIME(3) NULL,
    `last_read_at` DATETIME(3) NULL,

    INDEX `conversation_participants_anonymous_user_id_consent_status_idx`(`anonymous_user_id`, `consent_status`),
    UNIQUE INDEX `conversation_participants_conversation_id_anonymous_user_id_key`(`conversation_id`, `anonymous_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `conversation_messages` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `public_id` CHAR(36) NOT NULL,
    `conversation_id` INTEGER NOT NULL,
    `sender_id` INTEGER NOT NULL,
    `content` TEXT NOT NULL,
    `moderation_status` ENUM('APPROVED', 'FLAGGED', 'REJECTED') NOT NULL DEFAULT 'APPROVED',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `conversation_messages_public_id_key`(`public_id`),
    INDEX `conversation_messages_conversation_id_created_at_idx`(`conversation_id`, `created_at`),
    INDEX `conversation_messages_sender_id_idx`(`sender_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inbox_notifications` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `public_id` CHAR(36) NOT NULL,
    `recipient_id` INTEGER NOT NULL,
    `type` ENUM('LETTER_RECEIVED', 'LETTER_REPLY_RECEIVED', 'KINDNESS_RECEIVED', 'PERSPECTIVE_ANSWER_RECEIVED', 'KINDNESS_APPRECIATED', 'PERSPECTIVE_APPRECIATED', 'CONVERSATION_REQUESTED', 'CONVERSATION_ESTABLISHED', 'CONVERSATION_MESSAGE_RECEIVED') NOT NULL,
    `title` VARCHAR(140) NOT NULL,
    `body` VARCHAR(320) NOT NULL,
    `action_path` VARCHAR(200) NOT NULL,
    `reference_public_id` CHAR(36) NULL,
    `is_read` BOOLEAN NOT NULL DEFAULT false,
    `read_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `inbox_notifications_public_id_key`(`public_id`),
    INDEX `inbox_notifications_recipient_id_is_read_created_at_idx`(`recipient_id`, `is_read`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `push_subscriptions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `public_id` CHAR(36) NOT NULL,
    `anonymous_user_id` INTEGER NOT NULL,
    `endpoint` VARCHAR(512) NOT NULL,
    `endpoint_hash` CHAR(64) NOT NULL,
    `p256dh` VARCHAR(255) NOT NULL,
    `auth` VARCHAR(128) NOT NULL,
    `user_agent` VARCHAR(255) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `push_subscriptions_public_id_key`(`public_id`),
    UNIQUE INDEX `push_subscriptions_endpoint_hash_key`(`endpoint_hash`),
    INDEX `push_subscriptions_anonymous_user_id_is_active_idx`(`anonymous_user_id`, `is_active`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `saved_items` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `public_id` CHAR(36) NOT NULL,
    `anonymous_user_id` INTEGER NOT NULL,
    `item_type` ENUM('LETTER', 'PERSPECTIVE_QUESTION', 'KINDNESS_MESSAGE') NOT NULL,
    `letter_id` INTEGER NULL,
    `question_id` INTEGER NULL,
    `kindness_message_id` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `saved_items_public_id_key`(`public_id`),
    INDEX `saved_items_anonymous_user_id_created_at_idx`(`anonymous_user_id`, `created_at`),
    UNIQUE INDEX `saved_items_anonymous_user_id_item_type_letter_id_key`(`anonymous_user_id`, `item_type`, `letter_id`),
    UNIQUE INDEX `saved_items_anonymous_user_id_item_type_question_id_key`(`anonymous_user_id`, `item_type`, `question_id`),
    UNIQUE INDEX `saved_items_anonymous_user_id_item_type_kindness_message_id_key`(`anonymous_user_id`, `item_type`, `kindness_message_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_blocks` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `public_id` CHAR(36) NOT NULL,
    `blocker_id` INTEGER NOT NULL,
    `blocked_id` INTEGER NOT NULL,
    `reason` VARCHAR(160) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `user_blocks_public_id_key`(`public_id`),
    INDEX `user_blocks_blocked_id_idx`(`blocked_id`),
    UNIQUE INDEX `user_blocks_blocker_id_blocked_id_key`(`blocker_id`, `blocked_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `content_reports` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `public_id` CHAR(36) NOT NULL,
    `reporter_id` INTEGER NOT NULL,
    `reported_user_id` INTEGER NULL,
    `target_type` ENUM('LETTER', 'LETTER_REPLY', 'KINDNESS_MESSAGE', 'PERSPECTIVE_QUESTION', 'PERSPECTIVE_ANSWER', 'CONVERSATION_MESSAGE') NOT NULL,
    `target_public_id` CHAR(36) NOT NULL,
    `reason` ENUM('HARASSMENT', 'SPAM', 'SELF_HARM', 'HATE_SPEECH', 'PERSONAL_INFO', 'INAPPROPRIATE', 'OTHER') NOT NULL,
    `details` VARCHAR(500) NULL,
    `status` ENUM('OPEN', 'REVIEWED', 'ACTION_TAKEN', 'DISMISSED') NOT NULL DEFAULT 'OPEN',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `content_reports_public_id_key`(`public_id`),
    INDEX `content_reports_target_type_target_public_id_idx`(`target_type`, `target_public_id`),
    INDEX `content_reports_status_created_at_idx`(`status`, `created_at`),
    UNIQUE INDEX `content_reports_reporter_id_target_type_target_public_id_key`(`reporter_id`, `target_type`, `target_public_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `moderation_records` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `public_id` CHAR(36) NOT NULL,
    `target_type` ENUM('LETTER', 'LETTER_REPLY', 'KINDNESS_MESSAGE', 'PERSPECTIVE_QUESTION', 'PERSPECTIVE_ANSWER', 'CONVERSATION_MESSAGE') NOT NULL,
    `target_public_id` CHAR(36) NOT NULL,
    `action` ENUM('AUTO_FLAGGED', 'AUTO_BLOCKED', 'USER_REPORT_ESCALATED', 'APPROVED', 'HIDDEN', 'DELETED') NOT NULL,
    `reason` VARCHAR(255) NOT NULL,
    `risk_score` INTEGER NOT NULL DEFAULT 0,
    `metadata` JSON NULL,
    `retention_until` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `moderation_records_public_id_key`(`public_id`),
    INDEX `moderation_records_target_type_target_public_id_idx`(`target_type`, `target_public_id`),
    INDEX `moderation_records_action_created_at_idx`(`action`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `delivery_queue` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `public_id` CHAR(36) NOT NULL,
    `item_type` ENUM('LETTER', 'KINDNESS_MESSAGE') NOT NULL,
    `letter_id` INTEGER NULL,
    `kindness_message_id` INTEGER NULL,
    `category` VARCHAR(64) NULL,
    `country_preference` VARCHAR(8) NULL,
    `exclude_user_id` INTEGER NOT NULL,
    `status` ENUM('PENDING', 'MATCHED', 'CANCELLED', 'EXPIRED') NOT NULL DEFAULT 'PENDING',
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `matched_user_id` INTEGER NULL,
    `matched_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `delivery_queue_public_id_key`(`public_id`),
    UNIQUE INDEX `delivery_queue_letter_id_key`(`letter_id`),
    UNIQUE INDEX `delivery_queue_kindness_message_id_key`(`kindness_message_id`),
    INDEX `delivery_queue_item_type_status_category_country_preference__idx`(`item_type`, `status`, `category`, `country_preference`, `created_at`),
    INDEX `delivery_queue_exclude_user_id_idx`(`exclude_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `anonymous_sessions` ADD CONSTRAINT `anonymous_sessions_anonymous_user_id_fkey` FOREIGN KEY (`anonymous_user_id`) REFERENCES `anonymous_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `recovery_tokens` ADD CONSTRAINT `recovery_tokens_anonymous_user_id_fkey` FOREIGN KEY (`anonymous_user_id`) REFERENCES `anonymous_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `letters` ADD CONSTRAINT `letters_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `anonymous_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `letter_deliveries` ADD CONSTRAINT `letter_deliveries_letter_id_fkey` FOREIGN KEY (`letter_id`) REFERENCES `letters`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `letter_deliveries` ADD CONSTRAINT `letter_deliveries_recipient_user_id_fkey` FOREIGN KEY (`recipient_user_id`) REFERENCES `anonymous_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `letter_replies` ADD CONSTRAINT `letter_replies_letter_id_fkey` FOREIGN KEY (`letter_id`) REFERENCES `letters`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `letter_replies` ADD CONSTRAINT `letter_replies_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `anonymous_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `letter_replies` ADD CONSTRAINT `letter_replies_recipient_user_id_fkey` FOREIGN KEY (`recipient_user_id`) REFERENCES `anonymous_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `letter_replies` ADD CONSTRAINT `letter_replies_parent_reply_id_fkey` FOREIGN KEY (`parent_reply_id`) REFERENCES `letter_replies`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `perspective_questions` ADD CONSTRAINT `perspective_questions_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `anonymous_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `perspective_answers` ADD CONSTRAINT `perspective_answers_question_id_fkey` FOREIGN KEY (`question_id`) REFERENCES `perspective_questions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `perspective_answers` ADD CONSTRAINT `perspective_answers_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `anonymous_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `kindness_requests` ADD CONSTRAINT `kindness_requests_requester_id_fkey` FOREIGN KEY (`requester_id`) REFERENCES `anonymous_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `kindness_messages` ADD CONSTRAINT `kindness_messages_sender_id_fkey` FOREIGN KEY (`sender_id`) REFERENCES `anonymous_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `kindness_messages` ADD CONSTRAINT `kindness_messages_recipient_id_fkey` FOREIGN KEY (`recipient_id`) REFERENCES `anonymous_users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `kindness_messages` ADD CONSTRAINT `kindness_messages_kindness_request_id_fkey` FOREIGN KEY (`kindness_request_id`) REFERENCES `kindness_requests`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `conversations` ADD CONSTRAINT `conversations_source_letter_id_fkey` FOREIGN KEY (`source_letter_id`) REFERENCES `letters`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `conversations` ADD CONSTRAINT `conversations_source_question_id_fkey` FOREIGN KEY (`source_question_id`) REFERENCES `perspective_questions`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `conversations` ADD CONSTRAINT `conversations_source_answer_id_fkey` FOREIGN KEY (`source_answer_id`) REFERENCES `perspective_answers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `conversations` ADD CONSTRAINT `conversations_initiated_by_id_fkey` FOREIGN KEY (`initiated_by_id`) REFERENCES `anonymous_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `conversation_participants` ADD CONSTRAINT `conversation_participants_conversation_id_fkey` FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `conversation_participants` ADD CONSTRAINT `conversation_participants_anonymous_user_id_fkey` FOREIGN KEY (`anonymous_user_id`) REFERENCES `anonymous_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `conversation_messages` ADD CONSTRAINT `conversation_messages_conversation_id_fkey` FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `conversation_messages` ADD CONSTRAINT `conversation_messages_sender_id_fkey` FOREIGN KEY (`sender_id`) REFERENCES `anonymous_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inbox_notifications` ADD CONSTRAINT `inbox_notifications_recipient_id_fkey` FOREIGN KEY (`recipient_id`) REFERENCES `anonymous_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `push_subscriptions` ADD CONSTRAINT `push_subscriptions_anonymous_user_id_fkey` FOREIGN KEY (`anonymous_user_id`) REFERENCES `anonymous_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `saved_items` ADD CONSTRAINT `saved_items_anonymous_user_id_fkey` FOREIGN KEY (`anonymous_user_id`) REFERENCES `anonymous_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `saved_items` ADD CONSTRAINT `saved_items_letter_id_fkey` FOREIGN KEY (`letter_id`) REFERENCES `letters`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `saved_items` ADD CONSTRAINT `saved_items_question_id_fkey` FOREIGN KEY (`question_id`) REFERENCES `perspective_questions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `saved_items` ADD CONSTRAINT `saved_items_kindness_message_id_fkey` FOREIGN KEY (`kindness_message_id`) REFERENCES `kindness_messages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_blocks` ADD CONSTRAINT `user_blocks_blocker_id_fkey` FOREIGN KEY (`blocker_id`) REFERENCES `anonymous_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_blocks` ADD CONSTRAINT `user_blocks_blocked_id_fkey` FOREIGN KEY (`blocked_id`) REFERENCES `anonymous_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `content_reports` ADD CONSTRAINT `content_reports_reporter_id_fkey` FOREIGN KEY (`reporter_id`) REFERENCES `anonymous_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `content_reports` ADD CONSTRAINT `content_reports_reported_user_id_fkey` FOREIGN KEY (`reported_user_id`) REFERENCES `anonymous_users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `delivery_queue` ADD CONSTRAINT `delivery_queue_letter_id_fkey` FOREIGN KEY (`letter_id`) REFERENCES `letters`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `delivery_queue` ADD CONSTRAINT `delivery_queue_kindness_message_id_fkey` FOREIGN KEY (`kindness_message_id`) REFERENCES `kindness_messages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `delivery_queue` ADD CONSTRAINT `delivery_queue_exclude_user_id_fkey` FOREIGN KEY (`exclude_user_id`) REFERENCES `anonymous_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
