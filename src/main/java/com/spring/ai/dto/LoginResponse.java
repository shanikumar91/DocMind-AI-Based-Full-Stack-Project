package com.spring.ai.dto;

public record LoginResponse(
        String accessToken,
        UserDto user
) {
}
