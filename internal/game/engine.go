package game

import (
	"errors"
	"math"
	"math/rand"
	"sync"
	"time"

	"github.com/google/uuid"
)

type RoundState string

const (
	RoundStateBetting RoundState = "betting"
	RoundStateRunning RoundState = "running"
	RoundStateCrashed RoundState = "crashed"
)

type EventType string

const (
	EventRoundCreated EventType = "round_created"
	EventRoundStarted EventType = "round_started"
	EventTick         EventType = "tick"
	EventBetPlaced    EventType = "bet_placed"
	EventCashOut      EventType = "cash_out"
	EventRoundCrashed EventType = "round_crashed"
	EventRoundSettled EventType = "round_settled"
)

type EngineOptions struct {
	BettingDuration    time.Duration
	TickInterval       time.Duration
	RoundCooldown      time.Duration
	BaseGrowthRate     float64
	MaxCrashMultiplier float64
	MinCrashMultiplier float64
}

func DefaultOptions() EngineOptions {
	return EngineOptions{
		BettingDuration:    3 * time.Second,
		TickInterval:       120 * time.Millisecond,
		RoundCooldown:      2 * time.Second,
		BaseGrowthRate:     0.15, // Linear growth: multiplier increases by 0.15 per second
		MinCrashMultiplier: 1.2,
		MaxCrashMultiplier: 20.0,
	}
}

type GameEvent struct {
	Type      EventType     `json:"type"`
	Timestamp time.Time     `json:"timestamp"`
	Round     RoundSnapshot `json:"round"`
	Payload   interface{}   `json:"payload,omitempty"`
}

type RoundSnapshot struct {
	RoundID         string     `json:"roundId"`
	State           RoundState `json:"state"`
	Multiplier      float64    `json:"multiplier"`
	CrashMultiplier float64    `json:"crashMultiplier"`
	BettingEndsAt   time.Time  `json:"bettingEndsAt"`
	StartedAt       time.Time  `json:"startedAt"`
}

type BetSnapshot struct {
	PlayerID          string   `json:"playerId"`
	Amount            float64  `json:"amount"`
	CashOutMultiplier *float64 `json:"cashOutMultiplier,omitempty"`
}

type Round struct {
	ID              string
	State           RoundState
	CrashMultiplier float64
	Multiplier      float64
	BettingEndsAt   time.Time
	StartedAt       time.Time
}

type Bet struct {
	PlayerID          string
	Amount            float64
	PlacedAt          time.Time
	CashOutMultiplier *float64
}

type Engine struct {
	opts EngineOptions

	mu    sync.RWMutex
	round *Round
	bets  map[string]*Bet
	rng   *rand.Rand

	subsMu      sync.RWMutex
	subscribers map[uint64]chan GameEvent
	nextSubID   uint64

	stopCh  chan struct{}
	stopped chan struct{}
	once    sync.Once
	started bool
}

func NewEngine(opts EngineOptions) *Engine {
	defaults := DefaultOptions()
	if opts.BettingDuration == 0 {
		opts.BettingDuration = defaults.BettingDuration
	}
	if opts.TickInterval == 0 {
		opts.TickInterval = defaults.TickInterval
	}
	if opts.RoundCooldown == 0 {
		opts.RoundCooldown = defaults.RoundCooldown
	}
	if opts.BaseGrowthRate == 0 {
		opts.BaseGrowthRate = defaults.BaseGrowthRate
	}
	if opts.MinCrashMultiplier == 0 {
		opts.MinCrashMultiplier = defaults.MinCrashMultiplier
	}
	if opts.MaxCrashMultiplier == 0 {
		opts.MaxCrashMultiplier = defaults.MaxCrashMultiplier
	}
	seed := rand.NewSource(time.Now().UnixNano())
	return &Engine{
		opts:        opts,
		bets:        make(map[string]*Bet),
		rng:         rand.New(seed),
		subscribers: make(map[uint64]chan GameEvent),
		stopCh:      make(chan struct{}),
		stopped:     make(chan struct{}),
	}
}

func (e *Engine) Start() {
	e.mu.Lock()
	if e.started {
		e.mu.Unlock()
		return
	}
	e.started = true
	e.mu.Unlock()

	go e.loop()
}

func (e *Engine) Stop() {
	e.once.Do(func() {
		close(e.stopCh)
		<-e.stopped
		e.closeSubscribers()
	})
}

func (e *Engine) loop() {
	defer close(e.stopped)
	ticker := time.NewTicker(50 * time.Millisecond)
	defer ticker.Stop()

	for {
		if err := e.prepareNextRound(); err != nil {
			return
		}
		select {
		case <-time.After(e.opts.BettingDuration):
		case <-e.stopCh:
			return
		}
		if err := e.runRound(); err != nil {
			return
		}

		select {
		case <-time.After(e.opts.RoundCooldown):
		case <-e.stopCh:
			return
		}
	}
}

func (e *Engine) prepareNextRound() error {
	select {
	case <-e.stopCh:
		return errors.New("engine stopped")
	default:
	}

	round := &Round{
		ID:              uuid.NewString(),
		State:           RoundStateBetting,
		Multiplier:      1.0,
		CrashMultiplier: e.nextCrashMultiplier(),
		BettingEndsAt:   time.Now().Add(e.opts.BettingDuration),
	}

	e.mu.Lock()
	e.round = round
	e.bets = make(map[string]*Bet)
	e.mu.Unlock()

	e.broadcast(GameEvent{
		Type:      EventRoundCreated,
		Timestamp: time.Now(),
		Round:     e.snapshotRound(),
	})
	return nil
}

func (e *Engine) runRound() error {
	e.mu.Lock()
	if e.round == nil {
		e.mu.Unlock()
		return errors.New("no active round")
	}
	e.round.State = RoundStateRunning
	e.round.StartedAt = time.Now()
	e.mu.Unlock()

	e.broadcast(GameEvent{
		Type:      EventRoundStarted,
		Timestamp: time.Now(),
		Round:     e.snapshotRound(),
	})

	ticker := time.NewTicker(e.opts.TickInterval)
	defer ticker.Stop()

	for {
		select {
		case <-ticker.C:
			mult := e.advanceMultiplier()
			if mult >= e.roundCrashMultiplier() {
				e.handleCrash()
				return nil
			}
			e.broadcast(GameEvent{
				Type:      EventTick,
				Timestamp: time.Now(),
				Round:     e.snapshotRound(),
			})
		case <-e.stopCh:
			return errors.New("engine stopped")
		}
	}
}

func (e *Engine) advanceMultiplier() float64 {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.round == nil || e.round.StartedAt.IsZero() {
		return 1.0
	}
	// Calculate multiplier based on elapsed time since round started
	// Formula: mp = 1.0 + 4 * (elapsedSeconds/10)^1.5
	elapsedSeconds := time.Since(e.round.StartedAt).Seconds()
	e.round.Multiplier = 1.0 + 4*math.Pow(elapsedSeconds/10, 1.5)
	e.round.Multiplier = math.Max(1.0, e.round.Multiplier)
	return e.round.Multiplier
}

func (e *Engine) handleCrash() {
	e.mu.Lock()
	if e.round == nil {
		e.mu.Unlock()
		return
	}
	e.round.State = RoundStateCrashed
	e.round.Multiplier = e.round.CrashMultiplier
	currentRound := *e.round
	bets := make([]*Bet, 0, len(e.bets))
	for _, b := range e.bets {
		bCopy := *b
		bets = append(bets, &bCopy)
	}
	e.mu.Unlock()

	e.broadcast(GameEvent{
		Type:      EventRoundCrashed,
		Timestamp: time.Now(),
		Round: RoundSnapshot{
			RoundID:         currentRound.ID,
			State:           RoundStateCrashed,
			Multiplier:      currentRound.CrashMultiplier,
			CrashMultiplier: currentRound.CrashMultiplier,
			BettingEndsAt:   currentRound.BettingEndsAt,
			StartedAt:       currentRound.StartedAt,
		},
	})

	payload := make([]BetSnapshot, 0, len(bets))
	for _, bet := range bets {
		payload = append(payload, BetSnapshot{
			PlayerID:          bet.PlayerID,
			Amount:            bet.Amount,
			CashOutMultiplier: bet.CashOutMultiplier,
		})
	}

	e.broadcast(GameEvent{
		Type:      EventRoundSettled,
		Timestamp: time.Now(),
		Round:     e.snapshotRound(),
		Payload:   payload,
	})
}

func (e *Engine) roundCrashMultiplier() float64 {
	e.mu.RLock()
	defer e.mu.RUnlock()
	if e.round == nil {
		return 0
	}
	return e.round.CrashMultiplier
}

func (e *Engine) nextCrashMultiplier() float64 {
	value := e.opts.MinCrashMultiplier + e.rng.Float64()*(e.opts.MaxCrashMultiplier-e.opts.MinCrashMultiplier)
	return math.Round(value*100) / 100
}

func (e *Engine) snapshotRound() RoundSnapshot {
	e.mu.RLock()
	defer e.mu.RUnlock()
	if e.round == nil {
		return RoundSnapshot{}
	}
	return RoundSnapshot{
		RoundID:         e.round.ID,
		State:           e.round.State,
		Multiplier:      e.round.Multiplier,
		CrashMultiplier: e.round.CrashMultiplier,
		BettingEndsAt:   e.round.BettingEndsAt,
		StartedAt:       e.round.StartedAt,
	}
}

func (e *Engine) PlaceBet(playerID string, amount float64) (BetSnapshot, error) {
	if playerID == "" {
		return BetSnapshot{}, errors.New("playerID is required")
	}
	if amount <= 0 {
		return BetSnapshot{}, errors.New("amount must be positive")
	}

	e.mu.Lock()
	if e.round == nil || e.round.State != RoundStateBetting {
		e.mu.Unlock()
		return BetSnapshot{}, errors.New("betting closed")
	}
	if _, exists := e.bets[playerID]; exists {
		e.mu.Unlock()
		return BetSnapshot{}, errors.New("bet already placed")
	}
	bet := &Bet{
		PlayerID: playerID,
		Amount:   amount,
		PlacedAt: time.Now(),
	}
	e.bets[playerID] = bet

	// Create snapshot while holding lock
	roundSnap := RoundSnapshot{
		RoundID:         e.round.ID,
		State:           e.round.State,
		Multiplier:      e.round.Multiplier,
		CrashMultiplier: e.round.CrashMultiplier,
		BettingEndsAt:   e.round.BettingEndsAt,
		StartedAt:       e.round.StartedAt,
	}
	e.mu.Unlock()

	snapshot := BetSnapshot{
		PlayerID: bet.PlayerID,
		Amount:   bet.Amount,
	}

	e.broadcast(GameEvent{
		Type:      EventBetPlaced,
		Timestamp: time.Now(),
		Round:     roundSnap,
		Payload:   snapshot,
	})

	return snapshot, nil
}

func (e *Engine) CashOut(playerID string) (BetSnapshot, error) {
	e.mu.Lock()
	if e.round == nil || e.round.State != RoundStateRunning {
		e.mu.Unlock()
		return BetSnapshot{}, errors.New("cash out unavailable")
	}
	bet, exists := e.bets[playerID]
	if !exists {
		e.mu.Unlock()
		return BetSnapshot{}, errors.New("bet not found")
	}
	if bet.CashOutMultiplier != nil {
		e.mu.Unlock()
		return BetSnapshot{}, errors.New("already cashed out")
	}
	multiplier := e.round.Multiplier
	bet.CashOutMultiplier = &multiplier

	// Create snapshot while holding lock
	roundSnap := RoundSnapshot{
		RoundID:         e.round.ID,
		State:           e.round.State,
		Multiplier:      e.round.Multiplier,
		CrashMultiplier: e.round.CrashMultiplier,
		BettingEndsAt:   e.round.BettingEndsAt,
		StartedAt:       e.round.StartedAt,
	}
	e.mu.Unlock()

	snapshot := BetSnapshot{
		PlayerID:          bet.PlayerID,
		Amount:            bet.Amount,
		CashOutMultiplier: bet.CashOutMultiplier,
	}

	e.broadcast(GameEvent{
		Type:      EventCashOut,
		Timestamp: time.Now(),
		Round:     roundSnap,
		Payload:   snapshot,
	})

	return snapshot, nil
}

func (e *Engine) CurrentState() (RoundSnapshot, []BetSnapshot) {
	e.mu.RLock()
	defer e.mu.RUnlock()

	snap := e.snapshotRound()
	bets := make([]BetSnapshot, 0, len(e.bets))
	for _, bet := range e.bets {
		var multiplierCopy *float64
		if bet.CashOutMultiplier != nil {
			value := *bet.CashOutMultiplier
			multiplierCopy = &value
		}
		bets = append(bets, BetSnapshot{
			PlayerID:          bet.PlayerID,
			Amount:            bet.Amount,
			CashOutMultiplier: multiplierCopy,
		})
	}
	return snap, bets
}

func (e *Engine) Subscribe() (<-chan GameEvent, func()) {
	ch := make(chan GameEvent, 32)

	e.subsMu.Lock()
	id := e.nextSubID
	e.nextSubID++
	e.subscribers[id] = ch
	e.subsMu.Unlock()

	// push snapshot immediately
	snap, bets := e.CurrentState()
	initial := GameEvent{
		Type:      EventTick,
		Timestamp: time.Now(),
		Round:     snap,
		Payload:   bets,
	}
	e.safeSend(ch, initial)

	unsubscribe := func() {
		e.subsMu.Lock()
		if sub, ok := e.subscribers[id]; ok {
			delete(e.subscribers, id)
			close(sub)
		}
		e.subsMu.Unlock()
	}
	return ch, unsubscribe
}

func (e *Engine) broadcast(evt GameEvent) {
	e.subsMu.RLock()
	defer e.subsMu.RUnlock()
	for _, sub := range e.subscribers {
		e.safeSend(sub, evt)
	}
}

func (e *Engine) safeSend(ch chan GameEvent, evt GameEvent) {
	select {
	case ch <- evt:
	default:
		go func() {
			select {
			case ch <- evt:
			case <-time.After(500 * time.Millisecond):
			}
		}()
	}
}

func (e *Engine) closeSubscribers() {
	e.subsMu.Lock()
	defer e.subsMu.Unlock()
	for id, ch := range e.subscribers {
		close(ch)
		delete(e.subscribers, id)
	}
}
