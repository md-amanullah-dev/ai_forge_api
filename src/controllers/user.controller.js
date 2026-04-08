const { MessageCode } = require('@/types');

const { validateInput, userSchema } = require('@/validations');

const { response } = require('@/utils/response.util');

const { createModuleLogger } = require('@/logger');

const { UserService } = require('@/services');

const logger = createModuleLogger('UserController');

//  Gets the current user's profile details including roles.
const getUserProfileAsync = async (req, res) => {
  try {
    const userID = req.decoded.ID;

    const rsData = await UserService.getUserProfileAsync(userID);
    return response(rsData, res);
  } catch (error) {
    logger.error('Error in getUserProfileAsync:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Updates the current user's basic profile details.
const updateUserProfileAsync = async (req, res) => {
  try {
    const userID = req.decoded.ID;
    const updateData = req.body;

    // Validate input
    const validationErrors = validateInput(userSchema.update, updateData);
    if (validationErrors) {
      return response({ error: MessageCode.VALIDATION_ERROR, message: validationErrors?.join(', ') }, res);
    }

    // Update user record
    const rsData = await UserService.saveUserAsync(updateData, userID);
    return response(rsData, res);
  } catch (error) {
    logger.error('Error in updateUserProfileAsync:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

module.exports = {
  getUserProfileAsync,
  updateUserProfileAsync,
};
