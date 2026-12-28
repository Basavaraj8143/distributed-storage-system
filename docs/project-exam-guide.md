# ByteHarvest – Project Exam Guide

## 1. Title of Project

**ByteHarvest – Distributed Storage System**

ByteHarvest divides files into smaller chunks and stores copies across multiple storage nodes. It improves data availability and fault tolerance by monitoring nodes and restoring missing replicas when possible.

## 2. Methodology

1. **Upload** – The user uploads a file through the React dashboard.
2. **Chunking** – The master divides the file into chunks, 1 MiB by default.
3. **Checksum** – The master calculates a SHA-256 checksum for each chunk to help detect corruption.
4. **Replication** – Each chunk is stored on two different nodes by default.
5. **Metadata** – PostgreSQL stores file IDs, chunk order, checksums and replica locations.
6. **Monitoring** – Storage nodes periodically send heartbeats to the master.
7. **Recovery** – When a node fails, the master uses surviving copies to restore missing replicas if enough active nodes are available.
8. **Download** – The master retrieves and verifies chunks, combines them in order and returns the file.

## 3. Hardware and Software Requirements

### Hardware

Suggested specifications for a local demonstration

- Computer or laptop
- Intel Core i5 or equivalent recommended
- 8 GB RAM or more recommended
- Enough free disk space for Docker images and stored files

### Software

| Software | Purpose |
|---|---|
| Java 17 | Backend programming |
| Spring Boot | Backend services and REST APIs |
| React | Dashboard |
| PostgreSQL | Metadata database |
| Docker and Docker Compose | Run the services together |
| Maven | Java build management |

## 4. Objectives

- Develop a distributed file storage system.
- Divide files into chunks and distribute them across nodes.
- Maintain multiple copies of each chunk.
- Improve data availability and fault tolerance.
- Detect node failures using heartbeats.
- Restore missing replicas from valid surviving copies.
- Verify data integrity using checksums.

## 5. Outcomes

- Implemented file upload and download.
- Implemented chunking and replication across storage nodes.
- Developed a dashboard for viewing files and node status.
- Implemented heartbeat-based failure detection.
- Implemented automatic replica repair when valid copies and sufficient nodes are available.
- Added checksum verification to detect corrupted chunks.

## 6. Project Demonstration

1. Open the dashboard and explain the master, PostgreSQL and storage nodes.
2. Upload a sample file.
3. Open **Files** and show the chunks and replica locations.
4. Download the file and open it to confirm the result.
5. Open **Node Status** and show the active nodes.
6. In **Chaos Simulator**, take one node offline.
7. Show the node becoming stale and then failed. Explain how the master creates replacement copies.
8. Download the file again if a valid copy remains available.

The default stale and failed timeouts are 15 and 60 seconds since the last heartbeat. Allow extra time for scheduled checks and repair.

## 7. Viva Questions

**What is distributed storage?**  
A system that stores data across multiple storage nodes.

**What is a chunk?**  
A smaller part of a file.

**What is replication?**  
Storing copies of the same chunk on different nodes.

**What is a heartbeat?**  
A periodic signal that helps the master track whether a node is active.

**What is fault tolerance?**  
The ability to continue operating when some components fail.

**Why use PostgreSQL?**  
To store metadata about files, chunks and replica locations.

**What is self-healing?**  
Automatically restoring missing replicas from valid copies.

**What if all copies of a chunk are lost?**  
The file cannot be fully reconstructed unless a valid copy becomes available again.

## 8. Exam Checklist

- Write the five required sections in the lab/project exam script.
- Carry the project report signed by all concerned people.
- Bring a laptop and charger for the demonstration.
- Test the project and prepare a sample file before the exam.

## One-Minute Explanation

ByteHarvest is a distributed storage system built with Java, Spring Boot, React and PostgreSQL. The master splits uploaded files into chunks and stores copies on different nodes. PostgreSQL records where the chunks are stored. Nodes send heartbeats so the master can detect failures. If a node fails, the system can restore missing replicas from surviving copies. During download, the master verifies and combines the chunks to return the original file.
