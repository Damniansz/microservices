package com.example.api_gateway.security;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebFilter;
import org.springframework.web.server.WebFilterChain;

import reactor.core.publisher.Mono;

// Limitación de solicitudes por IP; se ejecuta antes que Spring Security (orden -100)
// shortcut: contador en memoria de un solo gateway
@Component
@Order(-200)
public class RateLimitFilter implements WebFilter {

    private record Ventana(long minuto, AtomicInteger solicitudes) {}

    private final Map<String, Ventana> ventanas = new ConcurrentHashMap<>();
    private final int limiteLogin;
    private final int limiteApi;

    public RateLimitFilter(@Value("${rate-limit.login:5}") int limiteLogin,
                           @Value("${rate-limit.api:100}") int limiteApi) {
        this.limiteLogin = limiteLogin;
        this.limiteApi = limiteApi;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, WebFilterChain chain) {
        boolean esLogin = exchange.getRequest().getPath().value().equals("/api/auth/login");
        int limite = esLogin ? limiteLogin : limiteApi;
        String ip = SecurityConfig.ip(exchange);
        long minutoActual = System.currentTimeMillis() / 60_000;

        Ventana ventana = ventanas.compute(ip + (esLogin ? ":login" : ":api"),
            (clave, actual) -> actual == null || actual.minuto() != minutoActual
                ? new Ventana(minutoActual, new AtomicInteger())
                : actual);

        if (ventana.solicitudes().incrementAndGet() > limite) {
            SecurityConfig.AUDITORIA.warn("429 LIMITE_EXCEDIDO {} {} ip={} limite={}/min",
                exchange.getRequest().getMethod(), exchange.getRequest().getPath(), ip, limite);
            exchange.getResponse().getHeaders().set("Retry-After", "60");
            return SecurityConfig.responder(exchange, HttpStatus.TOO_MANY_REQUESTS,
                "Demasiadas solicitudes, intente nuevamente en un minuto");
        }
        return chain.filter(exchange);
    }
}