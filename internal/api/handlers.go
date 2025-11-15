package api

import (
	"context"
	"net/http"
	"time"

	"crash/internal/game"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

type betRequest struct {
	PlayerID string  `json:"playerId" binding:"required"`
	Amount   float64 `json:"amount"`
	Action   string  `json:"action"`
}

type betResponse struct {
	Round game.RoundSnapshot `json:"round"`
	Bet   game.BetSnapshot   `json:"bet"`
}

type stateResponse struct {
	Round game.RoundSnapshot `json:"round"`
	Bets  []game.BetSnapshot `json:"bets"`
}

var wsUpgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

func (s *Server) handleBetRequest(c *gin.Context) {
	var req betRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	action := req.Action
	if action == "" {
		action = "place"
	}

	switch action {
	case "place":
		bet, err := s.engine.PlaceBet(req.PlayerID, req.Amount)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		round, _ := s.engine.CurrentState()
		c.JSON(http.StatusOK, betResponse{Round: round, Bet: bet})
	case "cashout":
		bet, err := s.engine.CashOut(req.PlayerID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		round, _ := s.engine.CurrentState()
		c.JSON(http.StatusOK, betResponse{Round: round, Bet: bet})
	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": "unknown action"})
	}
}

func (s *Server) handleState(c *gin.Context) {
	round, bets := s.engine.CurrentState()
	c.JSON(http.StatusOK, stateResponse{
		Round: round,
		Bets:  bets,
	})
}

func (s *Server) handleWebSocket(c *gin.Context) {
	conn, err := wsUpgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		return
	}
	defer conn.Close()

	ctx, cancel := context.WithCancel(c.Request.Context())
	defer cancel()

	go func() {
		defer cancel()
		conn.SetReadLimit(512)
		conn.SetReadDeadline(time.Now().Add(60 * time.Second))
		conn.SetPongHandler(func(string) error {
			conn.SetReadDeadline(time.Now().Add(60 * time.Second))
			return nil
		})
		for {
			if _, _, err := conn.ReadMessage(); err != nil {
				return
			}
		}
	}()

	events, unsubscribe := s.engine.Subscribe()
	defer unsubscribe()

	ticker := time.NewTicker(30 * time.Second)
	defer ticker.Stop()

	for {
		select {
		case evt, ok := <-events:
			if !ok {
				return
			}
			conn.SetWriteDeadline(time.Now().Add(5 * time.Second))
			if err := conn.WriteJSON(evt); err != nil {
				return
			}
		case <-ticker.C:
			conn.SetWriteDeadline(time.Now().Add(5 * time.Second))
			if err := conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		case <-ctx.Done():
			return
		}
	}
}

