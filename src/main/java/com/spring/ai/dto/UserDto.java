package com.spring.ai.dto;

import com.spring.ai.entity.Role;

public record UserDto(
        Long id,
        String username,
        String email,
        Role role
) {
}
