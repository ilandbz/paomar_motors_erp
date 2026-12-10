package outbox

import "time"

// RetrySchedule defines the exponential backoff required for transient SUNAT/network errors.
var RetrySchedule = []time.Duration{
	5 * time.Second,
	30 * time.Second,
	2 * time.Minute,
	10 * time.Minute,
}

type Event struct {
	ID             string
	BranchID       string
	AggregateType  string
	AggregateID    string
	EventType      string
	PayloadJSON    []byte
	IdempotencyKey string
	Attempts       int
}

// NextRetry returns the next backoff duration and whether the event should move to DEAD_LETTER.
func NextRetry(attempt int) (delay time.Duration, deadLetter bool) {
	if attempt < 0 {
		attempt = 0
	}
	if attempt >= len(RetrySchedule) {
		return 0, true
	}
	return RetrySchedule[attempt], false
}
