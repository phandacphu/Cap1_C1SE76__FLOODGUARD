const express = require("express");

const {
  listHistoricalFloodPoints,
  listHistoricalFloodAreas,
  listHistoricalFloodBuffers,
  listHistoricalFloodRadar,
} = require("../controllers/flood-history.controller");

const router = express.Router();


router.get("/points", listHistoricalFloodPoints);
router.get("/areas", listHistoricalFloodAreas);


router.get("/buffers", listHistoricalFloodBuffers);


router.get("/radar", listHistoricalFloodRadar);

module.exports = router;
