package com.campaign.web.security;

import com.campaign.application.port.SessionServicePort;
import com.campaign.domain.exception.DomainException;
import com.campaign.domain.exception.ErrorCode;
import com.campaign.domain.model.UserId;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.core.MethodParameter;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

/**
 * 从 HttpOnly Cookie 解析并校验当前登录用户，未登录直接抛出 UNAUTHORIZED (401)。
 */
@Component
public class CurrentUserArgumentResolver implements HandlerMethodArgumentResolver {

    private final SessionServicePort sessionService;

    public CurrentUserArgumentResolver(SessionServicePort sessionService) {
        this.sessionService = sessionService;
    }

    @Override
    public boolean supportsParameter(MethodParameter parameter) {
        return parameter.hasParameterAnnotation(CurrentUser.class)
                && UserId.class.equals(parameter.getParameterType());
    }

    @Override
    public Object resolveArgument(
            MethodParameter parameter,
            ModelAndViewContainer mavContainer,
            NativeWebRequest webRequest,
            WebDataBinderFactory binderFactory
    ) {
        HttpServletRequest request = webRequest.getNativeRequest(HttpServletRequest.class);
        if (request == null || request.getCookies() == null) {
            throw new DomainException(ErrorCode.UNAUTHORIZED, "请先登录后再继续操作");
        }
        String token = null;
        for (Cookie cookie : request.getCookies()) {
            if (SessionServicePort.SESSION_COOKIE_NAME.equals(cookie.getName())) {
                token = cookie.getValue();
                break;
            }
        }
        return sessionService.verifyToken(token)
                .orElseThrow(() -> new DomainException(ErrorCode.UNAUTHORIZED, "请先登录后再继续操作"));
    }
}
