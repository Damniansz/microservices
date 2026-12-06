package com.example.api_gateway.security;

import java.nio.charset.StandardCharsets;
import java.util.List;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.reactive.EnableWebFluxSecurity;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.MapReactiveUserDetailsService;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.jwt.NimbusReactiveJwtDecoder;
import org.springframework.security.oauth2.jwt.ReactiveJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.server.SecurityWebFilterChain;
import org.springframework.security.web.server.ServerAuthenticationEntryPoint;
import org.springframework.security.web.server.authorization.ServerAccessDeniedHandler;
import org.springframework.security.web.server.header.ReferrerPolicyServerHttpHeadersWriter.ReferrerPolicy;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.reactive.CorsConfigurationSource;
import org.springframework.web.cors.reactive.UrlBasedCorsConfigurationSource;
import org.springframework.web.server.ServerWebExchange;

import com.nimbusds.jose.jwk.source.ImmutableSecret;

import reactor.core.publisher.Mono;

@Configuration
@EnableWebFluxSecurity
public class SecurityConfig {

    static final Logger AUDITORIA = LoggerFactory.getLogger("AUDITORIA");

    private final SecretKey clave;

    public SecurityConfig(@Value("${jwt.secret}") String secreto) {
        // HS256 exige una clave de al menos 32 caracteres
        this.clave = new SecretKeySpec(secreto.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
    }

    // JWT + RBAC
    @Bean
    SecurityWebFilterChain securityWebFilterChain(ServerHttpSecurity http) {
        return http
            .csrf(ServerHttpSecurity.CsrfSpec::disable)
            .httpBasic(ServerHttpSecurity.HttpBasicSpec::disable)
            .formLogin(ServerHttpSecurity.FormLoginSpec::disable)
            .cors(Customizer.withDefaults())
            // Spring agrega X-Content-Type-Options, X-Frame-Options DENY y Cache-Control; se suma Referrer-Policy
            .headers(h -> h.referrerPolicy(r -> r.policy(ReferrerPolicy.NO_REFERRER)))
            .authorizeExchange(a -> a
                .pathMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                .pathMatchers("/", "/not-found", "/api/auth/login").permitAll()
                .pathMatchers("/docs/**", "/openapi/**", "/api/docs/**").permitAll()
                // USUARIO: consultar todo y registrar facturas
                .pathMatchers(HttpMethod.GET, "/api/**").hasAnyRole("ADMINISTRADOR", "USUARIO")
                .pathMatchers(HttpMethod.POST, "/api/facturas", "/api/facturas/*/detalles")
                    .hasAnyRole("ADMINISTRADOR", "USUARIO")
                // ADMINISTRADOR: crear, modificar y eliminar
                .pathMatchers("/api/**").hasRole("ADMINISTRADOR")
                .anyExchange().authenticated())
            .oauth2ResourceServer(o -> o
                .jwt(j -> j.jwtAuthenticationConverter(jwt -> Mono.just(new JwtAuthenticationToken(
                    jwt, List.of(new SimpleGrantedAuthority("ROLE_" + jwt.getClaimAsString("rol")))))))
                .authenticationEntryPoint(noAutenticado())
                .accessDeniedHandler(sinPermiso()))
            .exceptionHandling(e -> e
                .authenticationEntryPoint(noAutenticado())
                .accessDeniedHandler(sinPermiso()))
            .build();
    }

    @Bean
    ReactiveJwtDecoder jwtDecoder() {
        return NimbusReactiveJwtDecoder.withSecretKey(clave).macAlgorithm(MacAlgorithm.HS256).build();
    }

    @Bean
    JwtEncoder jwtEncoder() {
        return new NimbusJwtEncoder(new ImmutableSecret<>(clave));
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }

    // Las contraseñas llegan por variables de entorno, nunca escritas en el código
    @Bean
    MapReactiveUserDetailsService usuarios(PasswordEncoder encoder,
            @Value("${seguridad.admin-password}") String adminPassword,
            @Value("${seguridad.usuario-password}") String usuarioPassword) {
        return new MapReactiveUserDetailsService(
            User.withUsername("admin").password(encoder.encode(adminPassword)).roles("ADMINISTRADOR").build(),
            User.withUsername("usuario").password(encoder.encode(usuarioPassword)).roles("USUARIO").build());
    }

    // CORS, solo los orígenes del frontend
    @Bean
    CorsConfigurationSource corsConfigurationSource(@Value("${cors.origenes}") List<String> origenes) {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(origenes);
        config.setAllowedMethods(List.of("GET", "POST", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        config.setMaxAge(3600L);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    // Auditoría de accesos no autenticados (401)
    private ServerAuthenticationEntryPoint noAutenticado() {
        return (exchange, ex) -> {
            AUDITORIA.warn("401 NO_AUTENTICADO {} {} ip={} motivo={}",
                exchange.getRequest().getMethod(), exchange.getRequest().getPath(), ip(exchange), ex.getMessage());
            return responder(exchange, HttpStatus.UNAUTHORIZED, "Token ausente, inválido o expirado");
        };
    }

    // Auditoría de accesos denegados por rol (403)
    private ServerAccessDeniedHandler sinPermiso() {
        return (exchange, ex) -> exchange.getPrincipal()
            .map(p -> p.getName())
            .defaultIfEmpty("anonimo")
            .flatMap(usuario -> {
                AUDITORIA.warn("403 ACCESO_DENEGADO usuario={} {} {} ip={}",
                    usuario, exchange.getRequest().getMethod(), exchange.getRequest().getPath(), ip(exchange));
                return responder(exchange, HttpStatus.FORBIDDEN, "No tiene permisos para esta operación");
            });
    }

    static String ip(ServerWebExchange exchange) {
        var remoto = exchange.getRequest().getRemoteAddress();
        return remoto == null ? "desconocida" : remoto.getAddress().getHostAddress();
    }

    static Mono<Void> responder(ServerWebExchange exchange, HttpStatus status, String mensaje) {
        ServerHttpResponse response = exchange.getResponse();
        response.setStatusCode(status);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        byte[] cuerpo = ("{\"status\":" + status.value() + ",\"error\":\"" + mensaje + "\"}")
            .getBytes(StandardCharsets.UTF_8);
        return response.writeWith(Mono.just(response.bufferFactory().wrap(cuerpo)));
    }
}