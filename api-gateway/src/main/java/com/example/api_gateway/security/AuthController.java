package com.example.api_gateway.security;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.userdetails.MapReactiveUserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.server.ServerWebExchange;

import reactor.core.publisher.Mono;

@RestController
public class AuthController {

    public record LoginRequest(String usuario, String password) {}

    private final MapReactiveUserDetailsService usuarios;
    private final PasswordEncoder passwordEncoder;
    private final JwtEncoder jwtEncoder;

    public AuthController(MapReactiveUserDetailsService usuarios, PasswordEncoder passwordEncoder, JwtEncoder jwtEncoder) {
        this.usuarios = usuarios;
        this.passwordEncoder = passwordEncoder;
        this.jwtEncoder = jwtEncoder;
    }

    @PostMapping("/api/auth/login")
    public Mono<Map<String, Object>> login(@RequestBody LoginRequest datos, ServerWebExchange exchange) {
        if (datos.usuario() == null || datos.password() == null) {
            return Mono.error(new ResponseStatusException(HttpStatus.BAD_REQUEST, "usuario y password son obligatorios"));
        }

        return usuarios.findByUsername(datos.usuario())
            .filter(u -> passwordEncoder.matches(datos.password(), u.getPassword()))
            .map(u -> {
                String rol = u.getAuthorities().iterator().next().getAuthority().replace("ROLE_", "");
                Instant ahora = Instant.now();
                JwtClaimsSet claims = JwtClaimsSet.builder()
                    .subject(u.getUsername())
                    .claim("rol", rol)
                    .issuedAt(ahora)
                    .expiresAt(ahora.plus(1, ChronoUnit.HOURS))
                    .build();
                String token = jwtEncoder.encode(
                    JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();

                SecurityConfig.AUDITORIA.info("LOGIN_EXITOSO usuario={} rol={} ip={}",
                    u.getUsername(), rol, SecurityConfig.ip(exchange));
                return Map.<String, Object>of("token", token, "usuario", u.getUsername(), "rol", rol, "expiraEn", 3600);
            })
            .switchIfEmpty(Mono.defer(() -> {
                SecurityConfig.AUDITORIA.warn("LOGIN_FALLIDO usuario={} ip={}", datos.usuario(), SecurityConfig.ip(exchange));
                return Mono.error(new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Credenciales inválidas"));
            }));
    }
}