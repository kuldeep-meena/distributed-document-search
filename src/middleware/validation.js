const Joi = require('joi');

const schemas = {
  createDocument: Joi.object({
    title: Joi.string().required().max(500),
    content: Joi.string().required(),
    metadata: Joi.object().optional(),
  }),

  search: Joi.object({
    q: Joi.string().optional().allow(''),
    page: Joi.number().integer().min(1).default(1),
    size: Joi.number().integer().min(1).max(100).default(20),
    filters: Joi.object().optional(),
  }),
};

function validate(schema) {
  return (req, res, next) => {
    const data = req.method === 'GET' ? req.query : req.body;
    
    const { error, value } = schema.validate(data, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        details: error.details.map((d) => ({
          field: d.path.join('.'),
          message: d.message,
        })),
      });
    }

    if (req.method === 'GET') {
      req.query = value;
    } else {
      req.body = value;
    }

    next();
  };
}

module.exports = {
  validate,
  schemas,
};
