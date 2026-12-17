ALTER TABLE `devices` ADD `hardware_address` text;--> statement-breakpoint
CREATE INDEX `devices_protocol_hardware` ON `devices` (`protocol`,`hardware_address`);