package com.byteharvest.master.controller;

import com.byteharvest.master.service.HeartbeatService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@Tag(name = "Monitoring", description = "Node and cluster health")

public class MonitoringController {

    private final HeartbeatService heartbeatService;

    public MonitoringController(HeartbeatService heartbeatService) {
        this.heartbeatService = heartbeatService;
    }

    @Operation(summary = "Node status",
            description = "Every known node with its last heartbeat (epoch ms) and status: ACTIVE, STALE, FAILED or UNKNOWN.")
    @GetMapping("/nodes/status")
    public List<Map<String, Object>> getNodeStatus() {
        List<Map<String, Object>> response = new ArrayList<>();
        Set<String> active = heartbeatService.getActiveNodes();
        Set<String> stale = heartbeatService.getStaleNodes();
        Set<String> failed = heartbeatService.getFailedNodes();

        for (String nodeId : heartbeatService.getKnownNodeIds()) {
            Map<String, Object> node = new HashMap<>();
            node.put("nodeId", nodeId);
            node.put("nodeUrl", heartbeatService.getNodeUrl(nodeId));
            node.put("lastHeartbeat", heartbeatService.getLastSeenMillis(nodeId));

            if (active.contains(nodeId)) {
                node.put("status", "ACTIVE");
            } else if (stale.contains(nodeId)) {
                node.put("status", "STALE");
            } else if (failed.contains(nodeId)) {
                node.put("status", "FAILED");
            } else {
                node.put("status", "UNKNOWN");
            }
            response.add(node);
        }

        return response;
    }

    @Operation(summary = "System health",
            description = "HEALTHY, DEGRADED (a node is STALE or FAILED) or UNKNOWN (no heartbeat yet), with node counts and ids.")
    @GetMapping("/system/health")
    public Map<String, Object> getSystemHealth() {
        int activeNodes = heartbeatService.getActiveNodes().size();
        int staleNodes = heartbeatService.getStaleNodes().size();
        int failedNodes = heartbeatService.getFailedNodes().size();

        String status;
        if (activeNodes == 0 && staleNodes == 0 && failedNodes == 0) {
            status = "UNKNOWN";
        } else if (failedNodes > 0 || staleNodes > 0) {
            status = "DEGRADED";
        } else {
            status = "HEALTHY";
        }

        Map<String, Object> response = new HashMap<>();
        response.put("status", status);
        response.put("activeNodes", activeNodes);
        response.put("staleNodes", staleNodes);
        response.put("failedNodes", failedNodes);
        response.put("activeNodeIds", heartbeatService.getActiveNodes());
        response.put("staleNodeIds", heartbeatService.getStaleNodes());
        response.put("failedNodeIds", heartbeatService.getFailedNodes());
        response.put("staleAfterSeconds", heartbeatService.getStaleAfterMs() / 1000);
        response.put("failedAfterSeconds", heartbeatService.getDeadAfterMs() / 1000);
        return response;
    }
}
