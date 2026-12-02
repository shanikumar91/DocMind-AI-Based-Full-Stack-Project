package com.spring.ai.dto;

import com.spring.ai.entity.Role;

public record RegisterUserRequest(
        String username,
        String password,
        String email
) {
}
