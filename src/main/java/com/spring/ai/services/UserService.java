package com.spring.ai.services;

import com.spring.ai.dto.RegisterUserRequest;
import com.spring.ai.dto.UserDto;
import com.spring.ai.entity.Role;
import com.spring.ai.entity.User;
import com.spring.ai.repository.UserRepository;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class UserService {
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    public UserDto registerUser(@Valid RegisterUserRequest registerUserRequest) {
        // Validation
        if(registerUserRequest.username().isBlank()){
            throw new IllegalArgumentException("username cannot be blank");
        }
        if(userRepository.existsByUsername(registerUserRequest.username())){
            throw new IllegalArgumentException("username already exists");
        }
        User user = new User();
        user.setUsername(registerUserRequest.username());
        user.setEmail(registerUserRequest.email());
        user.setPassword(passwordEncoder.encode(registerUserRequest.password()));
        user.setRole(Role.USER);
        User savedUser = userRepository.save(user);
        return new UserDto(savedUser.getId(), savedUser.getUsername(), savedUser.getEmail(), savedUser.getRole());
    }
}
