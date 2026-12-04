CREATE TABLE "PostImage" (
  "postId" TEXT NOT NULL,
  "bytes" BYTEA NOT NULL,
  CONSTRAINT "PostImage_pkey" PRIMARY KEY ("postId")
);

ALTER TABLE "PostImage" ADD CONSTRAINT "PostImage_postId_fkey"
  FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "Post_createdAt_id_idx" ON "Post"("createdAt", "id");
CREATE INDEX "Post_authorId_createdAt_idx" ON "Post"("authorId", "createdAt");
CREATE INDEX "Comment_postId_createdAt_idx" ON "Comment"("postId", "createdAt");
CREATE INDEX "Follow_followingId_idx" ON "Follow"("followingId");
