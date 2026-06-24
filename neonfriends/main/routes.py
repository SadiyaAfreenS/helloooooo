from flask import Blueprint, render_template, current_app, jsonify, request
from .. import db
from ..models import User, Profile, Friendship
import networkx as nx

main_bp = Blueprint('main', __name__, template_folder='templates')


@main_bp.route('/')
def index():
    return render_template('index.html')


@main_bp.route('/dashboard')
def dashboard():
    return render_template('dashboard.html')


@main_bp.route('/api/graph-data')
def api_graph():
    # build graph from SQLAlchemy models
    users = User.query.all()
    fr = Friendship.query.all()
    G = nx.Graph()
    for u in users:
        prof = Profile.query.filter_by(user_id=u.id).first()
        G.add_node(u.id, name=u.name or u.username, location=(prof.location if prof else None), interests=(prof.interests if prof else ''))
    for e in fr:
        G.add_edge(e.user_a, e.user_b)
    # communities
    try:
        comms = list(nx.community.greedy_modularity_communities(G))
    except Exception:
        comms = [list(c) for c in nx.connected_components(G)]
    nodes = [{'id': n, 'label': G.nodes[n]['name'], 'location': G.nodes[n].get('location'), 'interests': G.nodes[n].get('interests'), 'meta': {}} for n in G.nodes()]
    edges = [{'from': u, 'to': v} for u, v in G.edges()]
    return jsonify({'nodes': nodes, 'edges': edges, 'communities': [list(c) for c in comms]})
