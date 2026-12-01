import Team from "../models/team.model.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const getRankedTeams = async () => {
  const teams = await Team.find().sort({ points: -1 });

  if (!teams || teams.length === 0) {
    throw new ApiError(404, "No teams found for the leaderboard");
  }

  let previousPoints = null;
  let rank = 0;

  return teams.map((team, index) => {
    if (team.points !== previousPoints) {
      rank = index + 1;
      previousPoints = team.points;
    }

    return {
      rank,
      teamName: team.teamName,
      points: team.points,
    };
  });
};

const getLeaderboard = asyncHandler(async (_req, res) => {
  const leaderboard = (await getRankedTeams()).map(({ rank, teamName }) => ({
    rank,
    teamName,
  }));

  return res
    .status(200)
    .json(
      new ApiResponse(200, leaderboard, "Leaderboard fetched successfully"),
    );
});

const getAdminLeaderboard = asyncHandler(async (_req, res) => {
  const leaderboard = await getRankedTeams();

  return res
    .status(200)
    .json(
      new ApiResponse(200, leaderboard, "Leaderboard fetched successfully"),
    );
});

const getMyRank = asyncHandler(async (req, res) => {
  const team = await Team.findById(req.team._id).select("teamName points");

  if (!team) {
    throw new ApiError(404, "Team not found");
  }

  const teamsAhead = await Team.countDocuments({
    points: { $gt: team.points },
  });

  const rank = teamsAhead + 1;

  const data = {
    teamName: team.teamName,
    points: team.points,
    rank,
  };

  return res
    .status(200)
    .json(new ApiResponse(200, data, "Rank fetched successfully"));
});

export { getAdminLeaderboard, getLeaderboard, getMyRank };