from flask import Blueprint, render_template, request, redirect, url_for, flash
from werkzeug.security import generate_password_hash, check_password_hash
from flask_login import login_user, logout_user, login_required, current_user
from .. import db
from ..models import User, Profile
from passlib.hash import bcrypt

auth_bp = Blueprint('auth', __name__, url_prefix='/auth', template_folder='templates')


@auth_bp.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        email = request.form.get('email')
        password = request.form.get('password')
        user = User.query.filter((User.email == email) | (User.username == email)).first()
        if user and bcrypt.verify(password, user.password):
            login_user(user)
            return redirect(url_for('main.dashboard'))
        flash('Invalid credentials', 'danger')
    return render_template('auth/login.html')


@auth_bp.route('/register', methods=['GET', 'POST'])
def register():
    if request.method == 'POST':
        username = request.form.get('username')
        email = request.form.get('email')
        password = request.form.get('password')
        name = request.form.get('name')
        if User.query.filter_by(email=email).first() or User.query.filter_by(username=username).first():
            flash('User already exists', 'warning')
            return render_template('auth/register.html')
        hashpw = bcrypt.hash(password)
        u = User(username=username, email=email, password=hashpw, name=name)
        db.session.add(u)
        db.session.commit()
        # create empty profile
        p = Profile(user_id=u.id)
        db.session.add(p)
        db.session.commit()
        login_user(u)
        return redirect(url_for('main.dashboard'))
    return render_template('auth/register.html')


@auth_bp.route('/logout')
@login_required
def logout():
    logout_user()
    return redirect(url_for('main.index'))
