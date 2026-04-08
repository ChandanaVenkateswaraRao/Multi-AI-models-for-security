const router  = require('express').Router();
const protect = require('../middleware/auth');
const {
  getById,
  getHistory,
  deleteById
} = require('../controllers/analysisController');

// IMPORTANT: /history must be defined BEFORE /:id
// otherwise Express matches "history" as the :id param
router.get('/history', protect, getHistory);
router.get('/:id',     protect, getById);
router.delete('/:id',  protect, deleteById);

module.exports = router;