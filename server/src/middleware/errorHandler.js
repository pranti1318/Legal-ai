class AppError extends Error {
    constructor(message, statusCode, code = 'APP_ERROR') {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.isOperational = true;
        Error.captureStackTrace(this, this.constructor);
    }
}

class ValidationError extends AppError {
    constructor(message, details = null) {
        super(message, 400, 'VALIDATION_ERROR');
        this.details = details;
    }
}

class NotFoundError extends AppError {
    constructor(message = 'Resource not found') {
        super(message, 404, 'NOT_FOUND');
    }
}

class UnauthorizedError extends AppError {
    constructor(message = 'Unauthorized access') {
        super(message, 401, 'UNAUTHORIZED');
    }
}

class ForbiddenError extends AppError {
    constructor(message = 'Access forbidden') {
        super(message, 403, 'FORBIDDEN');
    }
}

class RateLimitError extends AppError {
    constructor(message = 'Too many requests') {
        super(message, 429, 'RATE_LIMIT');
    }
}

class InternalError extends AppError {
    constructor(message = 'Internal server error') {
        super(message, 500, 'INTERNAL_ERROR');
    }
}

const errorHandler = (err, req, res, next) => {
    let error = {
        message: err.message,
        statusCode: err.statusCode || 500,
        code: err.code || 'ERROR',
        ...(err.details && { details: err.details })
    };

    console.error(`[${new Date().toISOString()}] Error:`, {
        code: error.code,
        message: error.message,
        path: req.path,
        method: req.method,
        stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });

    if (err.name === 'CastError') {
        error = { message: 'Resource not found', statusCode: 404, code: 'NOT_FOUND' };
    }

    if (err.code === 11000) {
        error = { message: 'Duplicate field value entered', statusCode: 400, code: 'DUPLICATE_ERROR' };
    }

    if (err.name === 'ValidationError') {
        const message = Object.values(err.errors).map(val => val.message);
        error = { message, statusCode: 400, code: 'VALIDATION_ERROR', details: err.errors };
    }

    if (err.type === 'entity.parse.failed') {
        error = { message: 'Invalid JSON payload', statusCode: 400, code: 'PARSE_ERROR' };
    }

    res.status(error.statusCode).json({
        success: false,
        code: error.code,
        message: error.message,
        ...(error.details && { details: error.details }),
        timestamp: new Date().toISOString(),
        path: req.path
    });
};

const asyncHandler = (fn) => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = {
    errorHandler,
    asyncHandler,
    AppError,
    ValidationError,
    NotFoundError,
    UnauthorizedError,
    ForbiddenError,
    RateLimitError,
    InternalError
};
