package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/paomar-motors/erp/worker-go/internal/realtime"
)

func readSecretOrEnv(envKey, fileEnvKey string) (string, error) {
	if path := strings.TrimSpace(os.Getenv(fileEnvKey)); path != "" {
		raw, err := os.ReadFile(path)
		if err != nil {
			return "", err
		}
		return strings.TrimSpace(string(raw)), nil
	}
	val := strings.TrimSpace(os.Getenv(envKey))
	if val == "" {
		return "", errors.New("missing required configuration: " + envKey + " or " + fileEnvKey)
	}
	return val, nil
}

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))
	slog.SetDefault(logger)

	addr := os.Getenv("WORKER_HTTP_ADDR")
	if addr == "" {
		addr = ":8081"
	}

	if _, err := readSecretOrEnv("DATABASE_URL", "DATABASE_URL_FILE"); err != nil {
		logger.Warn("database configuration not yet present (running without DB poller)", "error", err)
	}

	hub := realtime.NewHub()

	mux := http.NewServeMux()
	mux.HandleFunc("GET /health/live", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"status":"ok","service":"worker-go"}`))
	})
	mux.HandleFunc("GET /ws/events", hub.ServeSSE)

	srv := &http.Server{
		Addr:              addr,
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	go func() {
		logger.Info("starting paomar worker-go", "addr", addr)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			logger.Error("worker http server failed", "error", err)
			os.Exit(1)
		}
	}()

	<-ctx.Done()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutdownCtx)
	logger.Info("paomar worker-go stopped cleanly")
}
