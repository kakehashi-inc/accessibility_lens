package server

import (
	"bufio"
	"encoding/json"
	"fmt"
	"io"
	"sync"
	"time"

	"github.com/kakehashi-inc/accessibility_lens/native/internal/api"
	"github.com/kakehashi-inc/accessibility_lens/native/internal/engine"
)

type Server struct {
	engine *engine.Engine
	input  io.Reader
	output io.Writer
	mu     sync.Mutex
}

func New(engine *engine.Engine, input io.Reader, output io.Writer) *Server {
	return &Server{engine: engine, input: input, output: output}
}

func (s *Server) Run() {
	done := make(chan struct{})
	defer close(done)
	go s.emitMetrics(done)

	scanner := bufio.NewScanner(s.input)
	scanner.Buffer(make([]byte, 4096), 1024*1024)
	for scanner.Scan() {
		var command api.Command
		if err := json.Unmarshal(scanner.Bytes(), &command); err != nil {
			s.write(api.Response{
				ProtocolVersion: api.ProtocolVersion,
				OK:              false,
				Error: &api.Failure{
					Code: "INVALID_ARGUMENT", Operation: "decode", Retryable: false, Detail: err.Error(),
				},
			})
			continue
		}
		response := s.engine.Handle(command)
		s.write(response)
		if command.Method == "shutdown" && response.OK {
			return
		}
	}
}

func (s *Server) emitMetrics(done <-chan struct{}) {
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-done:
			return
		case <-ticker.C:
			s.write(api.Event{ProtocolVersion: api.ProtocolVersion, Event: "metrics", Payload: s.engine.Status()})
		}
	}
}

func (s *Server) write(message any) {
	s.mu.Lock()
	defer s.mu.Unlock()
	data, err := json.Marshal(message)
	if err != nil {
		return
	}
	_, _ = fmt.Fprintf(s.output, "%s\n", data)
}
