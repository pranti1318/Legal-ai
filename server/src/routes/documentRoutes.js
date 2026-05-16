const express = require("express");
const router = express.Router();

const documentController = require("../controllers/documentController");

const {
  uploadDocument,
  getDocuments,
  getDocument,
  deleteDocument,
  getLlamaIndexAgent,
  chatWithLlamaIndexAgent,
} = documentController;

const {
  chatWithDocument,
  getChatHistory,
  clearChatHistory,
} = require("../controllers/documentChatController");

const { protect } = require("../middleware/auth");
const { asyncHandler } = require("../middleware/errorHandler");
const { cacheMiddleware } = require("../middleware/cache");
const upload = require("../middleware/upload");

router.use(protect);

router.post("/upload", upload.single("document"), asyncHandler(uploadDocument));
router.get("/", cacheMiddleware(15000), asyncHandler(getDocuments));
router.get("/:id", asyncHandler(getDocument));
router.delete("/:id", asyncHandler(deleteDocument));

router.post("/:documentId/chat", asyncHandler(chatWithDocument));
router.get(
  "/:documentId/chat-history",
  cacheMiddleware(10000),
  asyncHandler(getChatHistory),
);
router.delete("/:documentId/chat-history", asyncHandler(clearChatHistory));

router.post("/:documentId/agent/upload", asyncHandler(getLlamaIndexAgent));
router.post("/:documentId/agent/chat", asyncHandler(chatWithLlamaIndexAgent));

module.exports = router;
