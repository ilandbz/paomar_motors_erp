package realtime

import (
	"fmt"
	"net/http"
	"sync"
)

// Hub fans out branch-scoped realtime events (workshop Kanban, SUNAT CDR status) over SSE.
type Hub struct {
	mu      sync.RWMutex
	clients map[string]map[chan string]struct{}
}

func NewHub() *Hub {
	return &Hub{
		clients: make(map[string]map[chan string]struct{}),
	}
}

func (h *Hub) Subscribe(branchID string) (chan string, func()) {
	ch := make(chan string, 16)

	h.mu.Lock()
	if h.clients[branchID] == nil {
		h.clients[branchID] = make(map[chan string]struct{})
	}
	h.clients[branchID][ch] = struct{}{}
	h.mu.Unlock()

	unsubscribe := func() {
		h.mu.Lock()
		if subs, ok := h.clients[branchID]; ok {
			delete(subs, ch)
			if len(subs) == 0 {
				delete(h.clients, branchID)
			}
		}
		h.mu.Unlock()
		close(ch)
	}
	return ch, unsubscribe
}

// Broadcast delivers a JSON payload to all active subscribers of a branch without blocking.
func (h *Hub) Broadcast(branchID, payload string) {
	h.mu.RLock()
	defer h.mu.RUnlock()

	for ch := range h.clients[branchID] {
		select {
		case ch <- payload:
		default:
			// Drop if slow consumer buffer is full to protect hub responsiveness.
		}
	}
}

func (h *Hub) ServeSSE(w http.ResponseWriter, r *http.Request) {
	branchID := r.URL.Query().Get("branch_id")
	if branchID == "" {
		http.Error(w, "missing branch_id", http.StatusBadRequest)
		return
	}

	flusher, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, "streaming unsupported", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")

	ch, unsubscribe := h.Subscribe(branchID)
	defer unsubscribe()

	_, _ = fmt.Fprintf(w, "event: connected\ndata: {\"branch_id\":\"%s\"}\n\n", branchID)
	flusher.Flush()

	for {
		select {
		case <-r.Context().Done():
			return
		case msg, open := <-ch:
			if !open {
				return
			}
			_, _ = fmt.Fprintf(w, "data: %s\n\n", msg)
			flusher.Flush()
		}
	}
}
