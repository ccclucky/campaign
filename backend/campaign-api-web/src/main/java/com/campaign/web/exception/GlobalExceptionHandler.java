package com.campaign.web.exception;

import com.campaign.domain.exception.DomainException;
import com.campaign.domain.exception.ErrorCode;
import java.net.URI;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * 全局异常处理器：统一输出符合 RFC 9457 的 ProblemDetail 标准错误响应。
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger LOG = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(DomainException.class)
    public ProblemDetail handleDomainException(DomainException ex) {
        ErrorCode errorCode = ex.errorCode();
        ProblemDetail detail = ProblemDetail.forStatusAndDetail(
                HttpStatus.valueOf(errorCode.httpStatus()),
                ex.getMessage()
        );
        detail.setType(URI.create("urn:campaign:error:" + errorCode.name().toLowerCase()));
        detail.setTitle(errorCode.defaultMessage());
        detail.setProperty("code", errorCode.name());
        detail.setProperty("traceId", UUID.randomUUID().toString());
        return detail;
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail handleValidationException(MethodArgumentNotValidException ex) {
        ProblemDetail detail = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST,
                ErrorCode.INVALID_ARGUMENT.defaultMessage()
        );
        detail.setType(URI.create("urn:campaign:error:invalid_argument"));
        detail.setTitle(ErrorCode.INVALID_ARGUMENT.defaultMessage());
        detail.setProperty("code", ErrorCode.INVALID_ARGUMENT.name());
        detail.setProperty("traceId", UUID.randomUUID().toString());
        List<FieldErrorItem> fieldErrors = ex.getBindingResult().getFieldErrors().stream()
                .map(err -> new FieldErrorItem(err.getField(), err.getDefaultMessage()))
                .toList();
        detail.setProperty("fieldErrors", fieldErrors);
        return detail;
    }

    @ExceptionHandler(Exception.class)
    public ProblemDetail handleUnexpectedException(Exception ex) {
        String traceId = UUID.randomUUID().toString();
        LOG.error("未捕获系统异常 traceId={}", traceId, ex);
        ProblemDetail detail = ProblemDetail.forStatusAndDetail(
                HttpStatus.INTERNAL_SERVER_ERROR,
                ex.getMessage() != null ? ex.getMessage() : ErrorCode.INTERNAL_ERROR.defaultMessage()
        );
        detail.setType(URI.create("urn:campaign:error:internal_error"));
        detail.setTitle(ErrorCode.INTERNAL_ERROR.defaultMessage());
        detail.setProperty("code", ErrorCode.INTERNAL_ERROR.name());
        detail.setProperty("traceId", traceId);
        return detail;
    }

    public record FieldErrorItem(String field, String message) {
    }
}
