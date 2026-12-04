package com.campaign.web;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * 跨平台广告批量创建工作台 Java 后端启动入口。
 */
@SpringBootApplication(scanBasePackages = "com.campaign")
public class CampaignApplication {

    public static void main(String[] args) {
        SpringApplication.run(CampaignApplication.class, args);
    }
}
