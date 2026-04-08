const Analysis = require('../models/Analysis');

exports.getById = async (req, res) => {
  try {
    const analysis = await Analysis.findById(req.params.id);

    if (!analysis)
      return res.status(404).json({ message: 'Analysis not found' });

    // Check ownership
    if (analysis.user.toString() !== req.user._id.toString())
      return res.status(403).json({ message: 'Forbidden' });

    res.json(analysis);
  } catch (err) {
    console.error('[analysisController.getById]', err.message);
    res.status(500).json({ message: err.message });
  }
};

exports.getHistory = async (req, res) => {
  try {
    const page  = parseInt(req.query.page)  || 1;
    const limit = parseInt(req.query.limit) || 10;

    const filter = { user: req.user._id };

    const total = await Analysis.countDocuments(filter);
    const data  = await Analysis.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    res.json({ data, total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    console.error('[analysisController.getHistory]', err.message);
    res.status(500).json({ message: err.message });
  }
};

exports.deleteById = async (req, res) => {
  try {
    const analysis = await Analysis.findById(req.params.id);

    if (!analysis)
      return res.status(404).json({ message: 'Analysis not found' });

    if (analysis.user.toString() !== req.user._id.toString())
      return res.status(403).json({ message: 'Forbidden' });

    await analysis.deleteOne();
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    console.error('[analysisController.deleteById]', err.message);
    res.status(500).json({ message: err.message });
  }
};