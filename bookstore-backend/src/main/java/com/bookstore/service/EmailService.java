package com.bookstore.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final JavaMailSender mailSender;
    private final String mailHost;
    private final String fromAddress;

    public EmailService(
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${spring.mail.host:}") String mailHost,
            @Value("${spring.mail.username:no-reply@bookstore.local}") String fromAddress
    ) {
        this.mailSender = mailSenderProvider.getIfAvailable();
        this.mailHost = mailHost;
        this.fromAddress = fromAddress;
    }

    public void sendOtpEmail(String toEmail, String otp) {
        if (mailSender != null && StringUtils.hasText(mailHost)) {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(fromAddress);
            message.setTo(toEmail);
            message.setSubject("BookStore - Mã xác thực OTP");
            message.setText("Mã OTP xác thực tài khoản của bạn là: " + otp + "\nMã có hiệu lực trong 5 phút.");
            mailSender.send(message);
            return;
        }

        // Dev fallback when SMTP credentials are not configured
        log.info("[DEV-OTP] Email: {} | OTP: {} (valid for 5 minutes)", toEmail, otp);
    }

    public void sendPasswordResetOtpEmail(String toEmail, String otp) {
        if (mailSender != null && StringUtils.hasText(mailHost)) {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(fromAddress);
            message.setTo(toEmail);
            message.setSubject("[BookStore] Mã OTP đặt lại mật khẩu");
            message.setText("Mã OTP đặt lại mật khẩu của bạn là: " + otp
                    + "\nMã có hiệu lực trong 5 phút. Vui lòng không chia sẻ mã này cho người khác.");
            mailSender.send(message);
            return;
        }

        // Dev fallback when SMTP credentials are not configured
        log.info("[DEV-RESET-OTP] Email: {} | OTP: {} (valid for 5 minutes)", toEmail, otp);
    }
}
