package api

import (
	"context"
	"fmt"
	"net/http"
	"time"

	"crash/internal/game"

	"github.com/gin-gonic/gin"
)

type Server struct {
	engine     *game.Engine
	httpServer *http.Server
	router     *gin.Engine
}

// CORS middleware
func corsMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		origin := c.Request.Header.Get("Origin")

		// Allow requests from localhost (development)
		if origin != "" {
			c.Writer.Header().Set("Access-Control-Allow-Origin", origin)
		} else {
			c.Writer.Header().Set("Access-Control-Allow-Origin", "*")
		}

		c.Writer.Header().Set("Access-Control-Allow-Credentials", "true")
		c.Writer.Header().Set("Access-Control-Allow-Headers", "Content-Type, Content-Length, Accept-Encoding, X-CSRF-Token, Authorization, accept, origin, Cache-Control, X-Requested-With")
		c.Writer.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS, GET, PUT, DELETE")

		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}

		c.Next()
	}
}

func NewServer() (*Server, error) {
	gin.SetMode(gin.ReleaseMode)
	router := gin.New()
	router.Use(gin.Recovery())
	router.Use(corsMiddleware())

	engine := game.NewEngine(game.EngineOptions{})
	engine.Start()

	s := &Server{
		engine: engine,
		router: router,
		httpServer: &http.Server{
			Addr:              ":8080",
			Handler:           router,
			ReadHeaderTimeout: 5 * time.Second,
		},
	}

	s.registerRoutes()

	return s, nil
}

func (s *Server) ListenAndServe() error {
	fmt.Println("Server listening on :8080")
	err := s.httpServer.ListenAndServe()
	s.engine.Stop()
	return err
}

func (s *Server) Shutdown(ctx context.Context) error {
	defer s.engine.Stop()
	return s.httpServer.Shutdown(ctx)
}

func (s *Server) registerRoutes() {
	s.router.GET("/healthz", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"status": "ok",
		})
	})

	api := s.router.Group("/api")
	{
		api.POST("/bets", s.handleBetRequest)
		api.GET("/state", s.handleState)
		api.GET("/ws", s.handleWebSocket)
	}

}
