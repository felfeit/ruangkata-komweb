const topicsService = require("../services/topics.service");

async function getTopics(_req, res, next) {
  try {
    const topics = await topicsService.getTopics();

    return res.status(200).json({
      success: true,
      data: topics,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getTopics,
};
