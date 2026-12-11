const searchService = require("../services/search.service");

async function searchAll(req, res, next) {
  try {
    const result = await searchService.searchAll(req.query);

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  searchAll,
};
