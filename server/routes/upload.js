const router  = require('express').Router();
const protect = require('../middleware/auth');
const upload  = require('../middleware/multer');
const { uploadMedia } = require('../controllers/uploadController');

// POST /api/upload  — accepts image or video, sends to Python for deepfake detection
router.post('/', protect, upload.single('file'), uploadMedia);

module.exports = router;