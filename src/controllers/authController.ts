import { Request, Response } from 'express';
//import jwt from 'jsonwebtoken';
import User from '../models/User';
import jwt, { Secret, SignOptions } from "jsonwebtoken";
import sendEmail from '../config/email';
import crypto from 'crypto';

// Gerar JWT Token
const generateToken = (id: string): string => {
  const secret: Secret = process.env.JWT_SECRET as Secret;
  if (!secret) {
    // Falha rápida — evita passar string vazia e corrige erro de tipagem
    throw new Error('JWT_SECRET não está definido no environment');
  }

  const options: SignOptions = {
    expiresIn: (process.env.JWT_EXPIRE as string) || '1h',
  } as SignOptions;

  return jwt.sign({ id }, secret, options);
};


// @desc    Registrar novo usuário
// @route   POST /api/auth/register
// @access  Public
export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { nome, email, password, genero, telefone, dNasc } = req.body;

    // Verificar se usuário já existe
    const userExists = await User.findOne({ email });

    if (userExists) {
      res.status(400).json({
        success: false,
        message: 'Usuário já cadastrado com este email',
      });
      return;
    }

    // Criar usuário
    const user = await User.create({
      nome,
      email,
      password,
      genero,
      telefone,
      dNasc,
    });

  const token = generateToken(String(user._id));

    res.status(201).json({
      success: true,
      message: 'Usuário registrado com sucesso',
      data: {
        _id: user._id,
        nome: user.nome,
        email: user.email,
        genero: user.genero,
        telefone: user.telefone,
        dNasc: user.dNasc,
        createdAt: user.createdAt,
        token,
      },
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: 'Erro ao registrar usuário',
      error: error.message,
    });
  }
};

// @desc    Login de usuário
// @route   POST /api/auth/login
// @access  Public
export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    // Validar dados
    if (!email || !password) {
      res.status(400).json({
        success: false,
        message: 'Por favor, forneça email e senha',
      });
      return;
    }

    // Buscar usuário (incluindo password)
    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      res.status(401).json({
        success: false,
        message: 'Credenciais inválidas',
      });
      return;
    }

    // Verificar senha
    const isPasswordMatch = await user.comparePassword(password);

    if (!isPasswordMatch) {
      res.status(401).json({
        success: false,
        message: 'Credenciais inválidas',
      });
      return;
    }

  const token = generateToken(String(user._id));

    res.status(200).json({
      success: true,
      message: 'Login realizado com sucesso',
      data: {
        _id: user._id,
        nome: user.nome,
        email: user.email,
        genero: user.genero,
        telefone: user.telefone,
        dNasc: user.dNasc,
        token,
      },
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: 'Erro ao fazer login',
      error: error.message,
    });
  }
};

// @desc    Obter perfil do usuário atual
// @route   GET /api/auth/me
// @access  Private
export const getMe = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = req.user;

    res.status(200).json({
      success: true,
      data: {
        _id: user?._id,
        nome: user?.nome,
        email: user?.email,
        genero: user?.genero,
        telefone: user?.telefone,
        dNasc: user?.dNasc,
        createdAt: user?.createdAt,
        updatedAt: user?.updatedAt,
      },
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: 'Erro ao buscar perfil',
      error: error.message,
    });
  }
};

// @desc    Esqueci minha senha - Enviar email
// @route   POST /api/auth/forgot-password
// @access  Public
export const forgotPassword = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { email } = req.body;

    if (!email) {
      res.status(400).json({
        success: false,
        message: 'Por favor, forneça um email',
      });
      return;
    }

    const user = await User.findOne({ email });

    if (!user) {
      res.status(404).json({
        success: false,
        message: 'Usuário não encontrado com este email',
      });
      return;
    }

    // Gerar token de reset
    const resetToken = user.getResetPasswordToken();

    await user.save({ validateBeforeSave: false });

    // Criar URL de reset
    const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password/${resetToken}`;

    const message = `
      Você recebeu este email porque solicitou a recuperação de senha.
      
      Por favor, acesse o link abaixo para redefinir sua senha:
      
      ${resetUrl}
      
      Este link expira em 10 minutos.
      
      Se você não solicitou esta recuperação, ignore este email.
    `;

    const htmlMessage = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .button { display: inline-block; padding: 12px 30px; background: #667eea; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
          .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🔐 Recuperação de Senha</h1>
          </div>
          <div class="content">
            <p>Olá,</p>
            <p>Você solicitou a recuperação de senha para sua conta.</p>
            <p>Clique no botão abaixo para redefinir sua senha:</p>
            <p style="text-align: center;">
              <a href="${resetUrl}" class="button">Redefinir Senha</a>
            </p>
            <p><strong>Este link expira em 10 minutos.</strong></p>
            <p>Se você não solicitou esta recuperação, ignore este email.</p>
            <p>Por segurança, este link só pode ser usado uma vez.</p>
          </div>
          <div class="footer">
            <p>Este é um email automático, por favor não responda.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    try {
      await sendEmail({
        email: user.email,
        subject: 'Recuperação de Senha - Auth App',
        message,
        html: htmlMessage,
      });

      res.status(200).json({
        success: true,
        message: 'Email de recuperação enviado com sucesso',
        data: {
          email: user.email,
        },
      });
    } catch (error) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpire = undefined;

      await user.save({ validateBeforeSave: false });

      res.status(500).json({
        success: false,
        message: 'Erro ao enviar email. Tente novamente mais tarde.',
      });
    }
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: 'Erro ao processar recuperação de senha',
      error: error.message,
    });
  }
};

// @desc    Resetar senha
// @route   PUT /api/auth/reset-password/:resetToken
// @access  Public
export const resetPassword = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { password } = req.body;
    const resetToken = req.params.resetToken;

    if (!password) {
      res.status(400).json({
        success: false,
        message: 'Por favor, forneça uma nova senha',
      });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({
        success: false,
        message: 'Senha deve ter no mínimo 6 caracteres',
      });
      return;
    }

    // Hashear token para comparar com o banco
    const resetPasswordToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    const user = await User.findOne({
      resetPasswordToken,
      resetPasswordExpire: { $gt: Date.now() },
    });

    if (!user) {
      res.status(400).json({
        success: false,
        message: 'Token inválido ou expirado',
      });
      return;
    }

    // Definir nova senha
    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;

    await user.save();

    // Gerar novo token JWT
    const token = generateToken(user._id.toString());

    res.status(200).json({
      success: true,
      message: 'Senha redefinida com sucesso',
      data: {
        token,
      },
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: 'Erro ao redefinir senha',
      error: error.message,
    });
  }
};

// @desc    Atualizar perfil do usuário
// @route   PUT /api/auth/updateprofile
// @access  Private
export const updateProfile = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { nome, email, genero, telefone, dNasc } = req.body;

    const user = await User.findById(req.user?._id);

    if (!user) {
      res.status(404).json({
        success: false,
        message: 'Usuário não encontrado',
      });
      return;
    }

    user.nome = nome || user.nome;
    user.email = email || user.email;
    user.genero = genero || user.genero;
    user.telefone = telefone || user.telefone;
    user.dNasc = dNasc || user.dNasc;

    const updatedUser = await user.save();

    res.status(200).json({
      success: true,
      message: 'Perfil atualizado com sucesso',
      data: {
        _id: updatedUser._id,
        nome: updatedUser.nome,
        email: updatedUser.email,
        genero: updatedUser.genero,
        telefone: updatedUser.telefone,
        dNasc: updatedUser.dNasc,
        updatedAt: updatedUser.updatedAt,
      },
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: 'Erro ao atualizar perfil',
      error: error.message,
    });
  }
};

// @desc    Listar todos os usuários (para teste)
// @route   GET /api/auth/users
// @access  Private
export const getAllUsers = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const users = await User.find().select('-password');

    res.status(200).json({
      success: true,
      count: users.length,
      data: users,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: 'Erro ao buscar usuários',
      error: error.message,
    });
  }
};