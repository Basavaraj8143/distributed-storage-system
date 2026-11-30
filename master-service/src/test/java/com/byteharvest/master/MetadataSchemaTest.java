package com.byteharvest.master;

import com.byteharvest.master.entity.ChunkMetadataEntity;
import com.byteharvest.master.entity.ChunkReplicaEntity;
import com.byteharvest.master.entity.FileMetadataEntity;
import jakarta.persistence.PersistenceException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.context.annotation.Import;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * The metadata schema on a real PostgreSQL: the rules the README promises ("the database refuses duplicate
 * chunks and duplicate replicas, whatever the code does") and a save-and-reload round trip.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(PostgresTestConfig.class)
class MetadataSchemaTest {

    @Autowired
    private TestEntityManager em;

    private FileMetadataEntity newFile(String fileId) {
        FileMetadataEntity file = new FileMetadataEntity();
        file.setFileId(fileId);
        file.setOriginalFilename("a.txt");
        return em.persistAndFlush(file);
    }

    private ChunkMetadataEntity newChunk(FileMetadataEntity file, String chunkId, int index) {
        ChunkMetadataEntity chunk = new ChunkMetadataEntity();
        chunk.setChunkId(chunkId);
        chunk.setChunkIndex(index);
        chunk.setChecksum("checksum-" + chunkId);
        chunk.setFileMetadata(file);
        return chunk;
    }

    private void addReplica(ChunkMetadataEntity chunk, String nodeUrl) {
        ChunkReplicaEntity replica = new ChunkReplicaEntity();
        replica.setNodeUrl(nodeUrl);
        replica.setChunkMetadata(chunk);
        chunk.getReplicas().add(replica);
    }

    @Test
    void fileWithChunksAndReplicasSurvivesASaveAndReload() {
        FileMetadataEntity file = newFile("file-roundtrip");
        ChunkMetadataEntity chunk = newChunk(file, "chunk-1", 0);
        addReplica(chunk, "http://localhost:5001");
        addReplica(chunk, "http://localhost:5002");
        em.persistAndFlush(chunk);
        em.clear();

        FileMetadataEntity loaded = em.find(FileMetadataEntity.class, "file-roundtrip");

        assertNotNull(loaded);
        assertEquals(1, loaded.getChunks().size());
        ChunkMetadataEntity loadedChunk = loaded.getChunks().get(0);
        assertEquals("chunk-1", loadedChunk.getChunkId());
        assertEquals("checksum-chunk-1", loadedChunk.getChecksum());
        assertEquals(List.of("http://localhost:5001", "http://localhost:5002"),
                loadedChunk.replicaUrls().stream().sorted().toList());
    }

    @Test
    void aFileCannotHaveTwoChunksAtTheSamePosition() {
        FileMetadataEntity file = newFile("file-position");
        em.persistAndFlush(newChunk(file, "chunk-a", 0));

        assertThrows(PersistenceException.class, () -> em.persistAndFlush(newChunk(file, "chunk-b", 0)));
    }

    @Test
    void chunkIdsAreUnique() {
        FileMetadataEntity first = newFile("file-one");
        FileMetadataEntity second = newFile("file-two");
        em.persistAndFlush(newChunk(first, "same-chunk-id", 0));

        assertThrows(PersistenceException.class, () -> em.persistAndFlush(newChunk(second, "same-chunk-id", 0)));
    }

    @Test
    void aNodeCannotHoldTheSameChunkTwice() {
        FileMetadataEntity file = newFile("file-replica");
        ChunkMetadataEntity chunk = newChunk(file, "chunk-r", 0);
        addReplica(chunk, "http://localhost:5001");
        addReplica(chunk, "http://localhost:5001");

        assertThrows(PersistenceException.class, () -> em.persistAndFlush(chunk));
    }
}
