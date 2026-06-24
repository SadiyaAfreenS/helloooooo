from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_login import LoginManager
import os

db = SQLAlchemy()
login_manager = LoginManager()


def create_app(config_object=None):
    project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    app = Flask(__name__, static_folder=os.path.join(project_root, 'static'), template_folder=os.path.join(project_root, 'templates'))
    app.config['SECRET_KEY'] = os.environ.get('NEON_SECRET', 'dev-secret')
    app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///' + os.path.join(project_root, 'social.db')
    # allow multi-threaded access for dev and set engine options
    app.config['SQLALCHEMY_ENGINE_OPTIONS'] = {'connect_args': {'check_same_thread': False, 'timeout': 30}}
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

    db.init_app(app)
    login_manager.init_app(app)
    login_manager.login_view = 'auth.login'

    # import and register blueprints
    from .auth.routes import auth_bp
    from .main.routes import main_bp
    app.register_blueprint(auth_bp)
    app.register_blueprint(main_bp)

    # create database tables with retry (handle locked DB during concurrent access)
    import time
    from sqlalchemy.exc import OperationalError
    with app.app_context():
        # remove any stale SQLite journal files that can cause 'database is locked'
        try:
            journal = os.path.join(project_root, 'social.db-journal')
            if os.path.exists(journal):
                os.remove(journal)
            wal = os.path.join(project_root, 'social.db-wal')
            shm = os.path.join(project_root, 'social.db-shm')
            if os.path.exists(wal):
                os.remove(wal)
            if os.path.exists(shm):
                os.remove(shm)
        except Exception:
            pass

        attempts = 0
        created = False
        while attempts <= 8:
            try:
                db.create_all()
                created = True
                break
            except OperationalError:
                attempts += 1
                time.sleep(0.6)
        if not created:
            # If DB remains locked, log and continue so server can start for frontend work.
            print('Warning: could not create SQLite tables (database locked). Continuing without creating tables.')
        # seed sample data only if tables were created successfully
        if created:
            from .models import User, Profile, Friendship
            if User.query.count() == 0:
                sample = [
                    {'username':'alice','email':'alice@example.com','password':'password','name':'Alice'},
                    {'username':'bob','email':'bob@example.com','password':'password','name':'Bob'},
                    {'username':'carol','email':'carol@example.com','password':'password','name':'Carol'},
                    {'username':'david','email':'david@example.com','password':'password','name':'David'},
                    {'username':'eve','email':'eve@example.com','password':'password','name':'Eve'},
                ]
                from passlib.hash import bcrypt
                for u in sample:
                    user = User(username=u['username'], email=u['email'], password=bcrypt.hash(u['password']), name=u['name'])
                    db.session.add(user)
                    db.session.flush()
                    prof = Profile(user_id=user.id, location='Hyderabad', interests='ai,design')
                    db.session.add(prof)
                db.session.commit()
                # create some friendships
                users = User.query.limit(5).all()
                pairs = [(1,2),(1,3),(2,4),(3,4),(4,5)]
                for a,b in pairs:
                    db.session.add(Friendship(user_a=a, user_b=b))
                    db.session.add(Friendship(user_a=b, user_b=a))
                db.session.commit()

    return app
