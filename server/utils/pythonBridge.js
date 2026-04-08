const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');

exports.analyze = async (filePath, mediaType) => {
  const form = new FormData();
  form.append('file', fs.createReadStream(filePath));
  form.append('media_type', mediaType);

  const { data } = await axios.post(
    `${process.env.PYTHON_SERVICE_URL}/detect`,
    form,
    { headers: form.getHeaders(), timeout: 120000 }
  );

  return {
    verdict:         data.verdict,          // 'real' | 'fake' | 'uncertain'
    confidenceScore: data.confidence_score, // 0-100
    heatmapPath:     data.heatmap_path,
    facialScore:     data.facial_score,
    temporalScore:   data.temporal_score,
    artifacts:       data.artifacts || []
  };
};