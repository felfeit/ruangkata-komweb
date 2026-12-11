const express = require("express");
const router = express.Router();

const searchController = require("../controllers/search.controller");

// Unified search
router.get("/", searchController.searchAll);

module.exports = router;
